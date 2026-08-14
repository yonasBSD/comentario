package handlers

import (
	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/swag/conv"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations/api_general"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/svc"
)

func DashboardDailyStats(params api_general.DashboardDailyStatsParams, user *data.User) middleware.Responder {
	// Extract and parse the parameters
	numDays := conv.Value(params.Days)
	domainID, errm := parseUUIDPtr(params.Domain)
	if errm != nil {
		return errm
	}

	// Collect stats
	stSvc := svc.Services.StatsService(nil)
	var counts []uint64
	var err error
	switch params.Metric {
	case "comments":
		counts, err = stSvc.GetDailyCommentCounts(user.IsSuperuser, &user.ID, domainID, numDays)

	case "domainUsers":
		counts, err = stSvc.GetDailyDomainUserCounts(user.IsSuperuser, &user.ID, domainID, numDays)

	case "domainPages":
		counts, err = stSvc.GetDailyDomainPageCounts(user.IsSuperuser, &user.ID, domainID, numDays)

	case "views":
		counts, err = stSvc.GetDailyViewCounts(user.IsSuperuser, &user.ID, domainID, numDays)

	default:
		return exmodels.ErrorInvalidPropertyValue.WithDetails(params.Metric)
	}

	// Check for error
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewDashboardDailyStatsOK().WithPayload(counts)
}

func DashboardDomainStats(params api_general.DashboardDomainStatsParams, user *data.User) middleware.Responder {
	// Extract the parameters
	numDays := conv.Value(params.Days)

	stSvc := svc.Services.StatsService(nil)

	// Collect view stats
	vc, err := stSvc.GetTopDomains(user.IsSuperuser, svc.StatsTopPropViews, &user.ID, numDays, 5)
	if err != nil {
		return newError(err)
	}

	// Collect comment stats
	cc, err := stSvc.GetTopDomains(user.IsSuperuser, svc.StatsTopPropComments, &user.ID, numDays, 5)
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewDashboardDomainStatsOK().WithPayload(&api_general.DashboardDomainStatsOKBody{
		Comments: cc,
		Views:    vc,
	})
}

func DashboardPageStats(params api_general.DashboardPageStatsParams, user *data.User) middleware.Responder {
	// Extract and parse the parameters
	numDays := conv.Value(params.Days)
	domainID, errm := parseUUIDPtr(params.Domain)
	if errm != nil {
		return errm
	}

	stSvc := svc.Services.StatsService(nil)

	// Collect view stats
	vc, err := stSvc.GetTopPages(user.IsSuperuser, svc.StatsTopPropViews, &user.ID, domainID, numDays, 5)
	if err != nil {
		return newError(err)
	}

	// Collect comment stats
	cc, err := stSvc.GetTopPages(user.IsSuperuser, svc.StatsTopPropComments, &user.ID, domainID, numDays, 5)
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewDashboardPageStatsOK().WithPayload(&api_general.DashboardPageStatsOKBody{
		Comments: cc,
		Views:    vc,
	})
}

func DashboardPageViewStats(params api_general.DashboardPageViewStatsParams, user *data.User) middleware.Responder {
	// Extract and parse the parameters
	numDays := conv.Value(params.Days)
	domainID, errm := parseUUIDPtr(params.Domain)
	if errm != nil {
		return errm
	}

	// Translate the dimension into a column name
	var dim string
	switch params.Dimension {
	case "proto":
		dim = "proto"
	case "country":
		dim = "country"
	case "browser":
		dim = "ua_browser_name"
	case "os":
		dim = "ua_os_name"
	case "device":
		dim = "ua_device"
	default:
		return exmodels.ErrorInvalidPropertyValue.WithDetails("dimension")
	}

	// Collect stats
	stats, err := svc.Services.StatsService(nil).GetViewStats(user.IsSuperuser, dim, &user.ID, domainID, numDays)
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewDashboardPageViewStatsOK().WithPayload(stats)
}

func DashboardTotals(_ api_general.DashboardTotalsParams, user *data.User) middleware.Responder {
	// Query the data
	totals, err := svc.Services.StatsService(nil).GetTotals(user)
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewDashboardTotalsOK().WithPayload(totals.ToDTO())
}
