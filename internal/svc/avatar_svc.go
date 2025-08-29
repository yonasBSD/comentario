package svc

import (
	"bytes"
	"container/list"
	"crypto/sha256"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"io"
	"net/http"
	"sync"
	"time"

	"github.com/disintegration/imaging"
	"github.com/doug-martin/goqu/v9"
	"github.com/google/uuid"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/persistence"
	"gitlab.com/comentario/comentario/internal/util"
)

// AvatarService is a service interface for dealing with avatars
type AvatarService interface {
	// DownloadAndUpdateByUserID downloads an avatar from the specified URL and updates the given user. isCustom
	// indicates whether the avatar is customised by the user
	DownloadAndUpdateByUserID(userID *uuid.UUID, avatarURL string, isCustom bool) error
	// GetByUserID finds and returns an avatar for the given user. Returns (nil, nil) if no avatar exists
	GetByUserID(userID *uuid.UUID) (*data.UserAvatar, error)
	// SetFromGravatar tries to download an avatar from Gravatar and, if successful, updates the user. isCustom
	// indicates whether the avatar update was explicitly initiated by the user
	SetFromGravatar(userID *uuid.UUID, userEmail string, isCustom bool) error
	// SetFromGravatarAsync tries to download an avatar from Gravatar, blocking up until the standard timeout period,
	// and proceeds in the background if didn't complete in that time. Swallows any error
	SetFromGravatarAsync(userID *uuid.UUID, userEmail string, isCustom bool)
	// UpdateByUserID updates the given user's avatar in the database. r can be nil to remove the avatar, or otherwise
	// point to PNG or JPG data reader. isCustom indicates whether the avatar is customised by the user; ignored if r is
	// nil
	UpdateByUserID(userID *uuid.UUID, r io.Reader, isCustom bool) error
}

// AvatarProcessor is a generic service interface for background avatar fetchers. R is the type of avatar requests
// handled by the processor
type AvatarProcessor[R any] interface {
	// Enqueue adds a request to the queue
	Enqueue(req R)
}

// avatarService is a blueprint AvatarService implementation
type avatarService struct{ dbTxAware }

//----------------------------------------------------------------------------------------------------------------------

func (svc *avatarService) DownloadAndUpdateByUserID(userID *uuid.UUID, avatarURL string, isCustom bool) error {
	logger.Debugf("avatarService.DownloadAndUpdateByUserID(%s, %q, %v)", userID, avatarURL, isCustom)

	// Download the image
	resp, err := http.Get(avatarURL)
	if err != nil {
		return displayableError{
			error:      fmt.Errorf("avatarService.DownloadAndUpdateByUserID: HTTP GET failed: %w", err),
			id:         "resource-fetch-failed",
			statusCode: http.StatusBadGateway,
		}
	}
	defer util.LogError(resp.Body.Close, "avatarService.DownloadAndUpdateByUserID, resp.Body.Close()")

	// Make sure the HTTP status was successful
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return displayableError{
			error:      fmt.Errorf("avatarService.DownloadAndUpdateByUserID: HTTP status %d: %s", resp.StatusCode, resp.Status),
			id:         "resource-fetch-failed",
			statusCode: http.StatusBadGateway,
		}
	}

	// Limit the size of the response to 1 MiB to prevent DoS attacks that exhaust memory
	lr := &io.LimitedReader{R: resp.Body, N: 1024 * 1024}

	// Update the avatar
	return svc.UpdateByUserID(userID, lr, isCustom)
}

func (svc *avatarService) SetFromGravatar(userID *uuid.UUID, userEmail string, isCustom bool) error {
	logger.Debugf("avatarService.SetFromGravatar(%s, %q, %v)", userID, userEmail, isCustom)
	return svc.DownloadAndUpdateByUserID(
		userID,
		fmt.Sprintf(
			"https://gravatar.com/avatar/%x?s=%d&d=404",
			sha256.Sum256([]byte(userEmail)),
			data.UserAvatarSizes[data.UserAvatarSizeL]),
		isCustom)
}

func (svc *avatarService) SetFromGravatarAsync(userID *uuid.UUID, userEmail string, isCustom bool) {
	util.GoTimeout(
		util.AvatarFetchTimeout,
		func() { _ = svc.SetFromGravatar(userID, userEmail, isCustom) })
}

func (svc *avatarService) GetByUserID(userID *uuid.UUID) (*data.UserAvatar, error) {
	logger.Debugf("avatarService.GetByUserID(%s)", userID)

	// Anonymous has no avatar
	if *userID == data.AnonymousUser.ID {
		return nil, nil
	}

	// Query the database
	var ua data.UserAvatar
	if b, err := svc.dbx().From("cm_user_avatars").Where(goqu.Ex{"user_id": userID}).ScanStruct(&ua); err != nil {
		return nil, translateDBErrors("avatarService.GetByUserID/ScanStruct", err)
	} else if !b {
		// No avatar exists
		return nil, nil
	}

	// Succeeded
	return &ua, nil
}

func (svc *avatarService) UpdateByUserID(userID *uuid.UUID, r io.Reader, isCustom bool) error {
	logger.Debugf("avatarService.UpdateByUserID(%s, %v, %v)", userID, r, isCustom)

	// Try to find the existing avatar
	ua, err := svc.GetByUserID(userID)
	if err != nil {
		return err
	}

	// Do not let a non-custom avatar overwrite a custom one
	if !isCustom && ua != nil && ua.IsCustom {
		return nil
	}

	// If no avatar data provided
	if r == nil {
		// If a database record exists, delete it
		if ua != nil {
			if err = persistence.ExecOne(svc.dbx().Delete("cm_user_avatars").Where(goqu.Ex{"user_id": userID})); err != nil {
				return translateDBErrors("avatarService.UpdateByUserID/Delete", err)
			}
		}

		// Avatar data is provided. If there's an existing avatar
	} else if ua != nil {
		// Update the images
		if err = svc.readImage(r, ua); err != nil {
			return err
		}
		ua.UpdatedTime = time.Now().UTC()
		ua.IsCustom = isCustom

		// Update the database record
		if err = persistence.ExecOne(svc.dbx().Update("cm_user_avatars").Set(ua).Where(goqu.Ex{"user_id": userID})); err != nil {
			return translateDBErrors("avatarService.UpdateByUserID/Update", err)
		}

	} else {
		// No existing avatar record. Create a new avatar image set
		ua = &data.UserAvatar{UserID: *userID, UpdatedTime: time.Now().UTC(), IsCustom: isCustom}

		// Update the images
		if err = svc.readImage(r, ua); err != nil {
			return err
		}

		// Insert a new avatar database record
		if err = persistence.ExecOne(svc.dbx().Insert("cm_user_avatars").Rows(ua)); err != nil {
			return translateDBErrors("avatarService.UpdateByUserID/Insert", err)
		}
	}

	// Succeeded
	return nil
}

// decode turns data read from a buffer into an image
func (svc *avatarService) decode(r io.Reader) (image.Image, error) {
	logger.Debugf("avatarService.decode(%v)", r)

	// Decode the image
	img, imgFormat, err := image.Decode(r)
	if err != nil {
		return nil, err
	}
	logger.Debugf("Decoded avatar: format=%s, dimensions=%s", imgFormat, img.Bounds().Size())

	// If it's a PNG, flatten it against a white background
	if imgFormat == "png" {
		// Create a new white Image with the same dimension of PNG image
		bgImage := image.NewRGBA(img.Bounds())
		draw.Draw(bgImage, bgImage.Bounds(), &image.Uniform{C: color.White}, image.Point{}, draw.Src)

		// Paste the PNG image over the background
		draw.Draw(bgImage, bgImage.Bounds(), img, img.Bounds().Min, draw.Over)
		img = bgImage
	}

	// Succeeded
	return img, nil
}

// readImage reads the image data from the given reader and builds a set of images of the provided UserAvatar instance
func (svc *avatarService) readImage(r io.Reader, ua *data.UserAvatar) error {
	logger.Debugf("avatarService.readImage(%v, [%s])", r, &ua.UserID)

	// Decode the original image
	img, err := svc.decode(r)
	if err != nil {
		return err
	}

	// Make avatar images of all sizes and encode them into a JPEG
	for size, px := range data.UserAvatarSizes {
		var buf bytes.Buffer
		if err = imaging.Encode(&buf, imaging.Resize(img, px, 0, imaging.Lanczos), imaging.JPEG); err != nil {
			return err
		}
		ua.Set(size, buf.Bytes())
	}

	// Succeeded
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// newAvatarProcessor creates a new AvatarProcessor instance
func newAvatarProcessor[R any](applyFn func(r R) error) AvatarProcessor[R] {
	ap := &avatarProcessor[R]{
		incoming: make(chan bool),
		applyFn:  applyFn,
	}
	go ap.run()
	return ap
}

// avatarProcessor is a background avatar processor
type avatarProcessor[R any] struct {
	mu       sync.Mutex
	queue    list.List
	incoming chan bool
	applyFn  func(req R) error
}

func (p *avatarProcessor[R]) Enqueue(req R) {
	logger.Debugf("avatarProcessor[%T].Enqueue(%#[1]v)", req)

	// Enqueue the request
	p.mu.Lock()
	defer p.mu.Unlock()
	p.queue.PushBack(req)

	// Ping the avatar fetcher, non-blocking
	select {
	case p.incoming <- true:
	default:
	}
}

// run continuously processes the queue
func (p *avatarProcessor[R]) run() {
	// Loop until there are no more requests
	for {
		// Fetch the first request
		var req R
		avail := false
		p.mu.Lock()
		if el := p.queue.Front(); el != nil {
			req = p.queue.Remove(el).(R)
			avail = true
		} else {
			// The queue is empty, clear the incoming flag, non-blocking
			select {
			case <-p.incoming:
			default:
			}
		}
		p.mu.Unlock()

		// If there's anything to process, execute an avatar update
		if avail {
			_ = p.applyFn(req)
		} else {
			// The queue was empty, pause until we get an incoming request
			<-p.incoming
		}
	}
}
