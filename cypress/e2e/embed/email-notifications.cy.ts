import { COOKIES, DOMAIN_PAGES, DOMAINS, TEST_PATHS, USERS } from '../../support/cy-utils';

context('Email notifications', () => {

    const domainId = DOMAINS.localhost.id;
    const pageId = DOMAIN_PAGES.comments.id;
    const pagePath = TEST_PATHS.comments;

    const subjNewComment    = 'Comentario: New comment on Comments';
    const subjCommentStatus = 'Comentario: Comment status changed';

    const reasonModeratorsAll     = 'You&#39;ve received this email because the domain owner chose to notify moderators for all new comments by email.';
    const reasonModeratorsPending = 'You&#39;ve received this email because the domain owner chose to notify moderators of comments pending moderation by email.';
    const reasonReply             = 'You&#39;ve received this email because you opted in to receive email notifications for comment replies';
    const reasonCommentStatus     = 'You&#39;ve received this email because you opted in to receive email notifications for comment status updates.';
    const reasonNewCommentOnPage  = 'You&#39;ve received this email because you opted in to receive notifications about new comments on this page.';

    const textCommentPending = 'This comment is awaiting moderator approval.';

    beforeEach(cy.backendReset);

    context('moderator', () => {

        it('doesn\'t notify when disabled for domain', () => {
            // Disable moderator emails
            cy.backendPatchDomain(domainId, {modNotifyPolicy: 'none'});

            // Add an anonymous root comment
            cy.commentAddViaApi(domainId, pagePath, undefined, 'Blah 456');

            // Expect no email
            cy.backendHasNoEmail();
        });

        it('doesn\'t notify when disabled for moderator', () => {
            // Disable notifications for Ace
            cy.testSiteLoginViaApi(USERS.ace);
            cy.commenterUpdateSettingsViaApi({
                pageId,
                notifyReplies:           true,
                notifyModerator:         false,
                notifyCommentStatus:     true,
                notifyNewCommentsOnPage: false,
            });

            // Add an anonymous root comment
            cy.clearCookie(COOKIES.embedCommenterSession);
            cy.commentAddViaApi(domainId, pagePath, undefined, 'Anonymous Blah');

            // Expect 3 emails for other moderators
            cy.backendHasEmails(
                {to: USERS.jack.email,  subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Anonymous Blah']},
                {to: USERS.king.email,  subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Anonymous Blah']},
                {to: USERS.queen.email, subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Anonymous Blah']},
            );
        });

        it('notifies of pending comments', () => {
            // Add a comment by registered user
            cy.testSiteLoginViaApi(USERS.commenterOne);
            cy.commentAddViaApi(domainId, pagePath, undefined, 'My comment');

            // Expect no email
            cy.backendHasNoEmail();

            // Add an anonymous root comment
            cy.clearCookie(COOKIES.embedCommenterSession);
            cy.commentAddViaApi(domainId, pagePath, undefined, 'Pending blah');

            // Expect 4 emails: 1 for owner + 3 moderators
            cy.backendHasEmails(
                {to: USERS.ace.email,   subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Pending blah']},
                {to: USERS.jack.email,  subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Pending blah']},
                {to: USERS.king.email,  subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Pending blah']},
                {to: USERS.queen.email, subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Pending blah']},
            );
        });

        it('notifies of every comment', () => {
            // Set moderator emails to 'all'
            cy.backendPatchDomain(domainId, {modNotifyPolicy: 'all'});

            // Add a comment by registered user
            cy.testSiteLoginViaApi(USERS.commenterOne);
            cy.commentAddViaApi(domainId, pagePath, undefined, 'Just a comment');

            // Expect 4 emails: 1 for owner + 3 moderators
            cy.backendHasEmails(
                {to: USERS.ace.email,   subject: subjNewComment, inBody: [reasonModeratorsAll, 'Just a comment']},
                {to: USERS.jack.email,  subject: subjNewComment, inBody: [reasonModeratorsAll, 'Just a comment']},
                {to: USERS.king.email,  subject: subjNewComment, inBody: [reasonModeratorsAll, 'Just a comment']},
                {to: USERS.queen.email, subject: subjNewComment, inBody: [reasonModeratorsAll, 'Just a comment']},
            );

            // Add an anonymous root comment
            cy.clearCookie(COOKIES.embedCommenterSession);
            cy.commentAddViaApi(domainId, pagePath, undefined, 'Anon-blah');

            // Expect 8 emails now
            cy.backendHasEmails(
                {to: USERS.ace.email,   subject: subjNewComment, inBody: [reasonModeratorsAll, 'Just a comment']},
                {to: USERS.jack.email,  subject: subjNewComment, inBody: [reasonModeratorsAll, 'Just a comment']},
                {to: USERS.king.email,  subject: subjNewComment, inBody: [reasonModeratorsAll, 'Just a comment']},
                {to: USERS.queen.email, subject: subjNewComment, inBody: [reasonModeratorsAll, 'Just a comment']},
                {to: USERS.ace.email,   subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Anon-blah']},
                {to: USERS.jack.email,  subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Anon-blah']},
                {to: USERS.king.email,  subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Anon-blah']},
                {to: USERS.queen.email, subject: subjNewComment, inBody: [reasonModeratorsPending, textCommentPending, 'Anon-blah']},
            );
        });
    });

    context('reply', () => {

        // Get moderator emails out of the way
        beforeEach(() => cy.backendPatchDomain(domainId, {modNotifyPolicy: 'none'}));

        it('doesn\'t notify Anonymous', () => {
            // Reply on an anonymous comment
            cy.testSiteLoginViaApi(USERS.commenterOne);
            cy.commentAddViaApi(domainId, pagePath, '0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'It is a reply');

            // Expect no email
            cy.backendHasNoEmail();
        });

        it('doesn\'t notify when disabled', () => {
            // Disable reply notifications for Commenter Two
            cy.testSiteLoginViaApi(USERS.commenterTwo);
            cy.commenterUpdateSettingsViaApi({
                pageId,
                notifyReplies:           false,
                notifyModerator:         true,
                notifyCommentStatus:     true,
                notifyNewCommentsOnPage: false,
            });

            // Reply on Commenter Two's comment as Commenter One
            cy.testSiteLoginViaApi(USERS.commenterOne);
            cy.commentAddViaApi(domainId, pagePath, '64fb0078-92c8-419d-98ec-7f22c270ef3a', 'Chihuahua');

            // Expect no email
            cy.backendHasNoEmail();
        });

        it('notifies the author', () => {
            // Reply on Commenter Two's comment
            cy.testSiteLoginViaApi(USERS.commenterOne);
            cy.commentAddViaApi(domainId, pagePath, '64fb0078-92c8-419d-98ec-7f22c270ef3a', 'Chihuahua Dva');

            // Expect one email
            cy.backendHasEmails({to: USERS.commenterTwo.email, subject: subjNewComment, inBody: [reasonReply, 'Chihuahua Dva']});
        });
    });

    context('comment status', () => {

        // Get moderator emails out of the way
        beforeEach(() => cy.backendPatchDomain(domainId, {modNotifyPolicy: 'none'}));

        it('doesn\'t notify Anonymous', () => {
            // Write an anonymous comment
            cy.commentAddViaApi(domainId, pagePath, undefined, 'Pending comment')
                .then(r => {
                    expect(r.body.comment.isPending).true;
                    return r.body.comment;
                })
                .as('comment');

            // Expect no email yet
            cy.backendHasNoEmail();

            // Approve the comment
            cy.testSiteLoginViaApi(USERS.ace);
            cy.get('@comment').then((c: any) => cy.commentModerateViaApi(c.id, true));

            // Still no email
            cy.backendHasNoEmail();
        });

        [
            {status: 'rejected', approve: false, text: 'This comment was rejected by a moderator because it&#39;s spam or inappropriate.'},
            {status: 'approved', approve: true,  text: 'This comment has been approved by a moderator.'},
        ]
            .forEach(test => {

                // Make all new comments be marked pending
                beforeEach(() => cy.backendPatchDomain(domainId, {modAuthenticated: true}));

                it(`doesn't notify of ${test.status} comment when disabled`, () => {
                    // Disable comment status notifications for Commenter One and write a comment
                    cy.testSiteLoginViaApi(USERS.commenterOne);
                    cy.commenterUpdateSettingsViaApi({
                        pageId,
                        notifyReplies:           true,
                        notifyModerator:         true,
                        notifyCommentStatus:     false,
                        notifyNewCommentsOnPage: false,
                    });
                    cy.commentAddViaApi(domainId, pagePath, undefined, 'This is new')
                        .its('body.comment').as('comment')
                        .should('have.a.property', 'isPending', true);

                    // Expect no email yet
                    cy.backendHasNoEmail();

                    // Approve/Reject the comment
                    cy.testSiteLoginViaApi(USERS.ace);
                    cy.get('@comment').then((c: any) => cy.commentModerateViaApi(c.id, test.approve));

                    // Still no email
                    cy.backendHasNoEmail();
                });

                it(`notifies of ${test.status} comment when enabled`, () => {
                    // Write a comment as Commenter One
                    cy.testSiteLoginViaApi(USERS.commenterOne);
                    cy.commentAddViaApi(domainId, pagePath, undefined, 'This is new')
                        .its('body.comment').as('comment');

                    // Expect no email yet
                    cy.backendHasNoEmail();

                    // Approve/Reject the comment
                    cy.testSiteLoginViaApi(USERS.ace);
                    cy.get('@comment').then((c: any) => cy.commentModerateViaApi(c.id, test.approve));

                    // Expect one email
                    cy.backendHasEmails({to: USERS.commenterOne.email, subject: subjCommentStatus, inBody: [reasonCommentStatus, 'This is new', test.text]});
                });
            });
    });

    context('new comment on page', () => {

        it('notifies subscribers, but not the author', () => {
            // Enable new comment on page notifications for 3 users
            [USERS.jack, USERS.commenterOne, USERS.commenterTwo]
                .forEach(u => {
                    cy.testSiteLoginViaApi(u);
                    cy.commenterUpdateSettingsViaApi({
                        pageId,
                        notifyReplies:           false,
                        notifyModerator:         false,
                        notifyCommentStatus:     false,
                        notifyNewCommentsOnPage: true,
                    });
                });

            // Write a new comment
            cy.testSiteLoginViaApi(USERS.commenterOne);
            cy.commentAddViaApi(domainId, pagePath, undefined, 'New on page');

            // Expect two emails
            cy.backendHasEmails(
                {to: USERS.jack.email,         subject: subjNewComment, inBody: [reasonNewCommentOnPage, 'New on page']},
                {to: USERS.commenterTwo.email, subject: subjNewComment, inBody: [reasonNewCommentOnPage, 'New on page']},
            );
        });

        it('prioritises emails: moderator > reply > new comment', () => {
            // Set moderator emails to 'all'
            cy.backendPatchDomain(domainId, {modNotifyPolicy: 'all'});

            // Enable new comment on page notifications for a moderator and a user
            [USERS.ace, USERS.commenterTwo, USERS.commenterThree]
                .forEach(u => {
                    cy.testSiteLoginViaApi(u);
                    cy.commenterUpdateSettingsViaApi({
                        pageId,
                        notifyReplies:           true,
                        notifyModerator:         true,
                        notifyCommentStatus:     true,
                        notifyNewCommentsOnPage: true,
                    });
                });

            // Write a new reply comment
            cy.testSiteLoginViaApi(USERS.commenterOne);
            cy.commentAddViaApi(domainId, pagePath, '64fb0078-92c8-419d-98ec-7f22c270ef3a', 'Very new!');

            // Expect 5 emails
            cy.backendHasEmails(
                {to: USERS.ace.email,            subject: subjNewComment, inBody: [reasonModeratorsAll,    'Very new!']},
                {to: USERS.jack.email,           subject: subjNewComment, inBody: [reasonModeratorsAll,    'Very new!']},
                {to: USERS.king.email,           subject: subjNewComment, inBody: [reasonModeratorsAll,    'Very new!']},
                {to: USERS.queen.email,          subject: subjNewComment, inBody: [reasonModeratorsAll,    'Very new!']},
                {to: USERS.commenterTwo.email,   subject: subjNewComment, inBody: [reasonReply,            'Very new!']},
                {to: USERS.commenterThree.email, subject: subjNewComment, inBody: [reasonNewCommentOnPage, 'Very new!']},
            );
        });
    });
});
