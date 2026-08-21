// noinspection BadExpressionStatementJS

import { DOMAIN_PAGES, DomainConfigKey, DOMAINS, REGEXES, TEST_PATHS, UI_LANGUAGES, USERS } from '../../support/cy-utils';

/** ID of the domain most tests run against. */
const DOMAIN_ID = DOMAINS.localhost.id;

/** Origin the localhost domain accepts (its embed.origins.allowed is "$", i.e. the domain's own host). */
const ORIGIN = `http://${DOMAINS.localhost.host}`;

/** ID of a UUID-shaped object that doesn't exist. */
const UNKNOWN_ID = '00000000-0000-0000-0000-0000deadbeef';

const COMMENT = {
    /** Seeded comments on the Comments page. */
    comments: {
        sticky: '0b5e258b-ecc6-4a9c-9f31-f775d88a258b', // Root, sticky, anonymous comment
    },
    /** Seeded comments on the Dynamic page. */
    dynamic: {
        root:     '7a803058-8a80-4e64-96f3-bb1e881597c4',
        pending:  '5c3ed3a3-d1a9-484c-b2c5-b81904700b86',
        rejected: 'c5010e77-b6f2-454c-87ee-c6ee21a20431',
        deleted:  '59c63423-6671-4e62-97da-aca6d35a79db',
    },
};


interface EmbedRequestOptions {
    /** Request body, if any. */
    body?: any;
    /** Value for the X-User-Session header, if any. */
    token?: string;
    /** Value for the Origin header, if any. */
    origin?: string;
    /** Value for the Authorization header, if any. */
    auth?: string;
    /** Whether to fail the test on a non-2xx status (defaults to false: most tests verify the status themselves). */
    failOnStatusCode?: boolean;
}

/** Issue a request to the given Embed API endpoint. */
const embedRequest = (method: string, path: string, options?: EmbedRequestOptions) =>
    cy.request({
        method,
        url:              `/api/embed/${path}`,
        body:             options?.body,
        failOnStatusCode: options?.failOnStatusCode ?? false,
        headers: {
            ...(options?.token  ? {'X-User-Session': options.token} : undefined),
            ...(options?.origin ? {origin:           options.origin} : undefined),
            ...(options?.auth   ? {Authorization:    options.auth} : undefined),
        },
    });

/** Verify the given response is an error with the provided status, error ID and, optionally, details. */
const expectError = (r: Cypress.Response<any>, status: number, id: string, details?: string) => {
    expect(r.status) .eq(status);
    expect(r.body.id).eq(id);
    if (details !== undefined) {
        expect(r.body.details).eq(details);
    }
};

/** Verify the given response is a request validation failure (produced by go-swagger, hence carrying no error ID). */
const expectValidationError = (r: Cypress.Response<any>, message?: string) => {
    expect(r.status)      .eq(422);
    expect(r.body.id)     .undefined;
    expect(r.body.message).is.a('string');
    if (message !== undefined) {
        expect(r.body.message).eq(message);
    }
};

/** Sign the given commenter in on the given domain, returning their session token. */
const commenterLogin = (user: Cypress.User, domainId = DOMAIN_ID) =>
    embedRequest('POST', 'auth/login', {body: {email: user.email, password: user.password, domainId}})
        .then(r => {
            expect(r.status).eq(200);
            return r.body.sessionToken as string;
        });

/** Add a new comment on the localhost domain, returning the created comment. */
const commentAdd = (path: string, markdown: string, options?: {token?: string; parentId?: string; authorName?: string}) =>
    embedRequest('PUT', 'comments', {
        token: options?.token,
        body:  {
            domainId:     DOMAIN_ID,
            path,
            markdown,
            parentId:     options?.parentId,
            unregistered: !options?.token,
            authorName:   options?.authorName,
        },
    })
        .then(r => {
            expect(r.status).eq(200);
            return r.body.comment;
        });

context('API / Embed', () => {

    before(cy.backendReset);

    context('i18n', () => {

        let numAssets: number;

        // Determine the number of expected entries by looking at the en.yaml file
        before(() => cy.readFile('resources/i18n/en.yaml', 'utf-8')
            .then((data: string) => numAssets = data.match(/\{id:/g).length));

        const expectMessagesLang = (code: string, lang: string) => {
            cy.request({url: `/api/embed/i18n/${code}/messages`, followRedirect: false}).then(r => {
                expect(r.status).eq(200);
                expect(r.body).to.not.be.null;
                expect(Object.keys(r.body)).to.have.length(numAssets + 1); // An extra item for _lang
                expect(r.body._lang).to.equal(lang);
            });
        };

        context('known languages', () => {

            Object.entries(UI_LANGUAGES)
                .forEach(([code, name]) =>
                    it(`serves messages in ${code} - ${name}`, () => expectMessagesLang(code, code)));
        });

        context('fallback languages', () => {
            [
                {code: 'unknown',    want: 'en'},
                {code: 'en-US',      want: 'en'},
                {code: 'en-GB',      want: 'en'},
                {code: 'en-AU',      want: 'en'},
                {code: 'pt',         want: 'pt'},
                {code: 'pt-FOO',     want: 'pt'},
                {code: 'pt-br',      want: 'pt-BR'},
                {code: 'ru',         want: 'ru'},
                {code: 'ru-ru',      want: 'ru'},
                {code: 'ru-by',      want: 'ru'},
                {code: 'ru-UNKNOWN', want: 'ru'},
                {code: 'zh',         want: 'zh-Hans'},
                {code: 'zh-hans',    want: 'zh-Hans'},
                {code: 'zh-hans-my', want: 'zh-Hans'},
                {code: 'zh-my',      want: 'zh-Hant'}, // This is unexpected, but may not worth to hard-code it, so leave it anyway
                {code: 'zh-sg',      want: 'zh-Hans'},
                {code: 'zh-tw',      want: 'zh-Hant'},
            ]
                .forEach(test =>
                    it(`serves messages for ${test.code} as ${test.want}`,
                        () => expectMessagesLang(test.code, test.want)));
        });
    });

    context('EmbedAuthLogin', () => {

        beforeEach(cy.backendReset);

        it('signs a domain owner in', () =>
            embedRequest('POST', 'auth/login', {
                body: {email: USERS.ace.email, password: USERS.ace.password, domainId: DOMAIN_ID},
            })
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.sessionToken).is.a('string').and.not.empty;
                    expect(r.body.principal).to.deep.include({
                        id:                  USERS.ace.id,
                        email:               USERS.ace.email,
                        name:                USERS.ace.name,
                        langId:              'en',
                        isLocal:             true,
                        isSso:               false,
                        isConfirmed:         true,
                        isSuperuser:         false,
                        isOwner:             true,
                        isModerator:         true,
                        isCommenter:         true,
                        notifyReplies:       true,
                        notifyModerator:     true,
                        notifyCommentStatus: true,
                        customName:          '',
                        countDomainsOwned:   1,
                    });
                }));

        it('signs a plain commenter in', () =>
            commenterLogin(USERS.commenterTwo)
                // The returned token authenticates the commenter
                .then(token => embedRequest('POST', 'auth/user', {token}))
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body).to.deep.include({
                        id:                USERS.commenterTwo.id,
                        email:             USERS.commenterTwo.email,
                        name:              USERS.commenterTwo.name,
                        isOwner:           false,
                        isModerator:       false,
                        isCommenter:       true,
                        countDomainsOwned: 0,
                    });
                }));

        it('refuses a wrong password', () =>
            embedRequest('POST', 'auth/login', {
                body: {email: USERS.ace.email, password: 'wrong', domainId: DOMAIN_ID},
            })
                .then(r => expectError(r, 401, 'invalid-credentials')));

        it('refuses an unknown email', () =>
            embedRequest('POST', 'auth/login', {
                body: {email: 'nobody@example.com', password: 'test', domainId: DOMAIN_ID},
            })
                .then(r => expectError(r, 401, 'invalid-credentials')));

        it('refuses a federated user', () =>
            embedRequest('POST', 'auth/login', {
                body: {email: USERS.githubUser.email, password: 'test', domainId: DOMAIN_ID},
            })
                .then(r => expectError(r, 401, 'invalid-credentials')));

        it('refuses a banned user', () =>
            embedRequest('POST', 'auth/login', {
                body: {email: USERS.banned.email, password: USERS.banned.password, domainId: DOMAIN_ID},
            })
                .then(r => expectError(r, 400, 'user-banned')));

        it('errors on an unknown domain', () =>
            embedRequest('POST', 'auth/login', {
                body: {email: USERS.ace.email, password: USERS.ace.password, domainId: UNKNOWN_ID},
            })
                .then(r => expectError(r, 404, 'not-found')));

        it('rejects a malformed domain ID', () =>
            embedRequest('POST', 'auth/login', {
                body: {email: USERS.ace.email, password: USERS.ace.password, domainId: 'not-a-uuid'},
            })
                .then(r => expectValidationError(r)));

        it('rejects an incomplete body', () =>
            embedRequest('POST', 'auth/login', {body: {}})
                .then(r => expectValidationError(r)));
    });

    context('EmbedAuthLoginToken', () => {

        beforeEach(cy.backendReset);

        it('issues an anonymous token without authentication', () =>
            embedRequest('POST', 'auth/login/token')
                .then(r => {
                    expect(r.status)    .eq(200);
                    expect(r.body.token).match(/^[\da-f]{64}$/);
                }));

        it('refuses to redeem an anonymous token', () =>
            embedRequest('POST', 'auth/login/token')
                .then(r => embedRequest('PUT', 'auth/login/token', {
                    auth: `Bearer ${r.body.token}`,
                    body: {domainId: DOMAIN_ID},
                }))
                .then(r => expect(r.status).eq(401)));

        it('issues and redeems a bound token', () =>
            commenterLogin(USERS.king)
                // Request a token bound to the signed-in user
                .then(token => embedRequest('POST', 'auth/login/token', {token}))
                .then(r => {
                    expect(r.status).eq(200);
                    return r.body.token as string;
                })
                // Redeem it
                .then(token => embedRequest('PUT', 'auth/login/token', {
                    auth: `Bearer ${token}`,
                    body: {domainId: DOMAIN_ID},
                })
                    .then(r => {
                        expect(r.status).eq(200);
                        expect(r.body.sessionToken).is.a('string').and.not.empty;
                        expect(r.body.principal).to.deep.include({
                            id:          USERS.king.id,
                            email:       USERS.king.email,
                            name:        USERS.king.name,
                            isModerator: true,
                        });

                        // The token is disposable: it cannot be redeemed a second time
                        return embedRequest('PUT', 'auth/login/token', {
                            auth: `Bearer ${token}`,
                            body: {domainId: DOMAIN_ID},
                        });
                    }))
                .then(r => expect(r.status).eq(401)));

        it('refuses to redeem an unknown token', () =>
            embedRequest('PUT', 'auth/login/token', {
                auth: 'Bearer 0000000000000000000000000000000000000000000000000000000000000000',
                body: {domainId: DOMAIN_ID},
            })
                .then(r => expect(r.status).eq(401)));

        it('refuses to redeem a token without the Authorization header', () =>
            embedRequest('PUT', 'auth/login/token', {body: {domainId: DOMAIN_ID}})
                .then(r => expect(r.status).eq(401)));

        it('errors on redemption for an unknown domain', () =>
            commenterLogin(USERS.king)
                .then(token => embedRequest('POST', 'auth/login/token', {token}))
                .then(r => embedRequest('PUT', 'auth/login/token', {
                    auth: `Bearer ${r.body.token}`,
                    body: {domainId: UNKNOWN_ID},
                }))
                .then(r => expectError(r, 404, 'not-found')));
    });

    context('EmbedAuthLogout', () => {

        beforeEach(cy.backendReset);

        it('signs the commenter out, invalidating their session', () =>
            commenterLogin(USERS.queen)
                .then(token =>
                    embedRequest('POST', 'auth/logout', {token})
                        .then(r => {
                            expect(r.status).eq(204);

                            // The session token is no longer valid
                            return embedRequest('POST', 'auth/user', {token});
                        }))
                .then(r => expect(r.status).eq(204)));

        it('fails without a session header', () =>
            embedRequest('POST', 'auth/logout')
                .then(r => expect(r.status).eq(401)));

        it('fails with a bogus session header', () =>
            embedRequest('POST', 'auth/logout', {token: 'gibberish'})
                .then(r => expect(r.status).eq(401)));
    });

    context('EmbedAuthSignup', () => {

        beforeEach(cy.backendReset);

        const signupBody = {
            domainId:   DOMAIN_ID,
            email:      'newbie@example.com',
            name:       'New Bie',
            password:   'Passw0rd!',
            url:        `${ORIGIN}/`,
            websiteUrl: 'https://newbie.example.com/',
        };

        it('signs a new commenter up and lets them log in', () =>
            embedRequest('POST', 'auth/signup', {body: signupBody})
                .then(r => {
                    expect(r.status).eq(200);
                    // Commenter confirmation is disabled in the seeded config
                    expect(r.body.isConfirmed).true;

                    // The new user can sign in right away
                    return embedRequest('POST', 'auth/login', {
                        body: {email: signupBody.email, password: signupBody.password, domainId: DOMAIN_ID},
                    });
                })
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.principal).to.deep.include({
                        email:       signupBody.email,
                        name:        signupBody.name,
                        websiteUrl:  signupBody.websiteUrl,
                        isLocal:     true,
                        isConfirmed: true,
                        isOwner:     false,
                        isModerator: false,
                        isCommenter: true,
                    });
                    expect(r.body.principal.id).match(REGEXES.uuid);
                }));

        it('refuses an email registered locally', () =>
            embedRequest('POST', 'auth/signup', {body: {...signupBody, email: USERS.ace.email}})
                .then(r => expectError(r, 401, 'email-already-exists')));

        it('refuses an email registered federatively', () =>
            embedRequest('POST', 'auth/signup', {body: {...signupBody, email: USERS.githubUser.email}})
                .then(r => expectError(r, 401, 'login-using-idp', 'github')));

        it('refuses when local signup is disabled for the domain', () => {
            cy.backendUpdateDomainConfig(DOMAIN_ID, {[DomainConfigKey.localSignupEnabled]: false});
            embedRequest('POST', 'auth/signup', {body: signupBody})
                .then(r => expectError(r, 403, 'signups-forbidden'));
        });

        it('rejects a malformed signup URL', () =>
            embedRequest('POST', 'auth/signup', {body: {...signupBody, url: 'gibberish'}})
                .then(r => expectValidationError(r)));

        it('rejects an incomplete body', () =>
            embedRequest('POST', 'auth/signup', {body: {domainId: DOMAIN_ID}})
                .then(r => expectValidationError(r)));
    });

    context('EmbedAuthCurUserGet', () => {

        before(cy.backendReset);

        it('reports no user without a session header', () =>
            embedRequest('POST', 'auth/user')
                .then(r => {
                    expect(r.status).eq(204);
                    expect(r.body)  .undefined;
                }));

        it('reports no user for a bogus session header', () =>
            embedRequest('POST', 'auth/user', {token: 'gibberish'})
                .then(r => expect(r.status).eq(204)));

        it('returns the principal of the signed-in commenter', () =>
            commenterLogin(USERS.jack)
                .then(token => embedRequest('POST', 'auth/user', {token}))
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body).to.deep.include({
                        id:          USERS.jack.id,
                        email:       USERS.jack.email,
                        name:        USERS.jack.name,
                        isModerator: true,
                        isOwner:     false,
                    });
                }));
    });

    context('EmbedAuthCurUserUpdate', () => {

        beforeEach(cy.backendReset);

        it('fails without a session header', () =>
            embedRequest('PUT', 'auth/user', {body: {pageId: DOMAIN_PAGES.comments.id}})
                .then(r => expect(r.status).eq(401)));

        it('updates the notification settings', () =>
            commenterLogin(USERS.ace)
                .then(token =>
                    embedRequest('PUT', 'auth/user', {
                        token,
                        body: {
                            pageId:                  DOMAIN_PAGES.comments.id,
                            notifyReplies:           false,
                            notifyModerator:         false,
                            notifyCommentStatus:     false,
                            notifyNewCommentsOnPage: true,
                        },
                    })
                        .then(r => {
                            expect(r.status).eq(204);

                            // The domain-wide settings are reflected in the principal
                            return embedRequest('POST', 'auth/user', {token});
                        })
                        .then(r => {
                            expect(r.status).eq(200);
                            expect(r.body).to.deep.include({
                                notifyReplies:       false,
                                notifyModerator:     false,
                                notifyCommentStatus: false,
                            });

                            // The page-specific setting is reflected in the page info
                            return embedRequest('POST', 'comments', {
                                token,
                                origin: ORIGIN,
                                body:   {domainId: DOMAIN_ID, path: TEST_PATHS.comments},
                            });
                        }))
                .then(r => {
                    expect(r.status)                       .eq(200);
                    expect(r.body.pageInfo.notifyNewComments).true;
                }));

        it('rejects a custom name when the domain disallows it', () =>
            commenterLogin(USERS.ace)
                .then(token => embedRequest('PUT', 'auth/user', {
                    token,
                    body: {pageId: DOMAIN_PAGES.comments.id, customName: 'El Capitan'},
                }))
                .then(r => expectError(r, 400, 'invalid-prop-value', 'customName')));

        it('rejects a custom name for a non-moderator', () => {
            cy.backendUpdateDomainConfig(DOMAIN_ID, {[DomainConfigKey.commentCustomNameModerator]: true});
            commenterLogin(USERS.commenterTwo)
                .then(token => embedRequest('PUT', 'auth/user', {
                    token,
                    body: {pageId: DOMAIN_PAGES.comments.id, customName: 'Numero Dos'},
                }))
                .then(r => expectError(r, 400, 'invalid-prop-value', 'customName'));
        });

        it('applies a custom name of a moderator, which is used for new comments', () => {
            cy.backendUpdateDomainConfig(DOMAIN_ID, {[DomainConfigKey.commentCustomNameModerator]: true});
            commenterLogin(USERS.ace)
                .then(token =>
                    embedRequest('PUT', 'auth/user', {
                        token,
                        body: {pageId: DOMAIN_PAGES.comments.id, customName: 'El Capitan'},
                    })
                        .then(r => {
                            expect(r.status).eq(204);
                            return embedRequest('POST', 'auth/user', {token});
                        })
                        .then(r => {
                            expect(r.status)         .eq(200);
                            expect(r.body.customName).eq('El Capitan');

                            // A new comment carries the custom name
                            return commentAdd(TEST_PATHS.comments, 'Aye aye', {token});
                        }))
                .then(c => expect(c.authorName).eq('El Capitan'));
        });

        it('errors on an unknown page', () =>
            commenterLogin(USERS.ace)
                .then(token => embedRequest('PUT', 'auth/user', {token, body: {pageId: UNKNOWN_ID}}))
                .then(r => expectError(r, 404, 'not-found')));

        it('rejects a missing page ID', () =>
            commenterLogin(USERS.ace)
                .then(token => embedRequest('PUT', 'auth/user', {token, body: {}}))
                .then(r => expectValidationError(r)));
    });

    context('EmbedCommentList', () => {

        beforeEach(cy.backendReset);

        const listComments = (body: any, options?: EmbedRequestOptions) =>
            embedRequest('POST', 'comments', {origin: ORIGIN, ...options, body});

        it('returns comments, commenters and page info using host', () =>
            listComments({host: DOMAINS.localhost.host, path: TEST_PATHS.comments})
                .then(r => {
                    expect(r.status).eq(200);

                    // Verify the comment list
                    expect(r.body.comments).to.have.length(1);
                    expect(r.body.comments[0]).to.deep.include({
                        id:          COMMENT.comments.sticky,
                        pageId:      DOMAIN_PAGES.comments.id,
                        html:        '<p>This is a <b>root</b>, sticky comment</p>',
                        markdown:    'This is a **root**, sticky comment',
                        score:       0,
                        isSticky:    true,
                        isApproved:  true,
                        isPending:   false,
                        isDeleted:   false,
                        userCreated: USERS.anonymous.id,
                        url:         `${ORIGIN}${TEST_PATHS.comments}#comentario-${COMMENT.comments.sticky}`,
                    });

                    // Verify the commenter list
                    expect(r.body.commenters).to.have.length(1);
                    expect(r.body.commenters[0]).to.deep.include({
                        id:          USERS.anonymous.id,
                        name:        USERS.anonymous.name,
                        hasAvatar:   false,
                        isCommenter: true,
                        isModerator: false,
                        colourIndex: 0,
                    });

                    // Verify the page info in full
                    expect(r.body.pageInfo).to.yamlMatch(
                        // language=yaml
                        `
                        authAnonymous:               true
                        authLocal:                   true
                        authSso:                     true
                        authUnregisteredRequireName: false
                        baseDocsUrl:                 https://edge.docs.comentario.app
                        commentCustomNameModerator:  false
                        commentDeletionAuthor:       true
                        commentDeletionModerator:    true
                        commentEditingAuthor:        true
                        commentEditingModerator:     true
                        defaultLangId:               en
                        defaultSort:                 ta
                        domainId:                    ${DOMAIN_ID}
                        domainName:                  ${DOMAINS.localhost.name}
                        enableCommentVoting:         true
                        enableRss:                   true
                        federatedSignupEnabled:      true
                        idps:
                            - {id: apple,    name: Apple}
                            - {id: facebook, name: Facebook}
                            - {id: github,   name: GitHub}
                            - {id: gitlab,   name: GitLab}
                            - {id: google,   name: Google}
                            - {id: twitter,  name: Twitter}
                        isDomainReadonly:            false
                        isPageReadonly:              false
                        liveUpdateEnabled:           true
                        localSignupEnabled:          true
                        markdownImagesEnabled:       true
                        markdownLinksEnabled:        true
                        markdownSpoilersEnabled:     true
                        markdownTablesEnabled:       true
                        maxCommentLength:            4096
                        notifyNewComments:           false
                        pageId:                      ${DOMAIN_PAGES.comments.id}
                        privacyPolicyUrl:            https://edge.docs.comentario.app/en/legal/privacy/
                        showDeletedComments:         true
                        showLoginForUnauth:          true
                        ssoNonInteractive:           true
                        ssoSignupEnabled:            true
                        ssoUrl:                      http://localhost:8080/api/e2e/oauth/${DOMAIN_ID}/sso/noninteractive
                        termsOfServiceUrl:           https://edge.docs.comentario.app/en/legal/tos/
                        version:                     1.2.3
                        `);
                }));

        it('returns comments using domainId', () =>
            listComments({domainId: DOMAIN_ID, path: TEST_PATHS.comments})
                .then(r => {
                    expect(r.status)                .eq(200);
                    expect(r.body.comments)         .to.have.length(1);
                    expect(r.body.comments[0].id)   .eq(COMMENT.comments.sticky);
                    expect(r.body.pageInfo.pageId)  .eq(DOMAIN_PAGES.comments.id);
                    expect(r.body.pageInfo.domainId).eq(DOMAIN_ID);
                }));

        it('returns the entire comment thread of the home page', () =>
            listComments({domainId: DOMAIN_ID, path: TEST_PATHS.home})
                .then(r => {
                    expect(r.status)         .eq(200);
                    expect(r.body.comments)  .to.have.length(16);
                    expect(r.body.commenters).to.have.length(5);
                    // Two of the comments are root ones
                    expect(r.body.comments.filter((c: any) => !c.parentId)).to.have.length(2);
                }));

        it('hides pending, rejected and deleted comments from anonymous users', () =>
            listComments({domainId: DOMAIN_ID, path: TEST_PATHS.dynamic})
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.comments.map((c: any) => c.id)).deep.eq([COMMENT.dynamic.root]);

                    // Anonymous users don't see the markdown source of others' comments
                    expect(r.body.comments[0].markdown).undefined;
                }));

        it('shows pending comments and their reason to a moderator', () =>
            commenterLogin(USERS.king)
                .then(token => listComments({domainId: DOMAIN_ID, path: TEST_PATHS.dynamic}, {token}))
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.comments.map((c: any) => c.id))
                        .deep.eq([COMMENT.dynamic.root, COMMENT.dynamic.pending]);
                    expect(r.body.comments[1]).to.deep.include({
                        isPending:     true,
                        isApproved:    false,
                        markdown:      'Phishy reply',
                        pendingReason: 'Something is fishy here',
                    });

                    // Rejected and deleted comments stay hidden
                    const ids = r.body.comments.map((c: any) => c.id);
                    expect(ids).not.to.include(COMMENT.dynamic.rejected);
                    expect(ids).not.to.include(COMMENT.dynamic.deleted);
                }));

        it('reports a readonly page', () =>
            listComments({domainId: DOMAIN_ID, path: TEST_PATHS.readonly})
                .then(r => {
                    expect(r.status)                        .eq(200);
                    expect(r.body.pageInfo.isPageReadonly)  .true;
                    expect(r.body.pageInfo.isDomainReadonly).false;
                }));

        it('reports a readonly domain', () =>
            listComments(
                {domainId: DOMAINS.frozen.id, path: '/frozen/'},
                {origin: `http://${DOMAINS.frozen.host}`})
                .then(r => {
                    expect(r.status)                        .eq(200);
                    expect(r.body.pageInfo.isDomainReadonly).true;
                }));

        it('registers a new page on the fly', () =>
            listComments({domainId: DOMAIN_ID, path: '/brand/new/page/'})
                .then(r => {
                    expect(r.status)               .eq(200);
                    expect(r.body.comments)        .null;
                    expect(r.body.commenters)      .null;
                    expect(r.body.pageInfo.pageId) .match(REGEXES.uuid);
                    expect(r.body.pageInfo.pageId) .not.eq(DOMAIN_PAGES.comments.id);
                }));

        it('rejects a request from a disallowed origin', () =>
            listComments({domainId: DOMAIN_ID, path: TEST_PATHS.comments}, {origin: 'http://evil.example.org'})
                .then(r => expectError(
                    r, 403, 'domain-verification', 'failed check for origin host "evil.example.org"')));

        it('allows any origin when the domain says so', () => {
            cy.backendUpdateDomainConfig(DOMAIN_ID, {[DomainConfigKey.embedOriginsAllowed]: '*'});
            listComments({domainId: DOMAIN_ID, path: TEST_PATHS.comments}, {origin: 'http://evil.example.org'})
                .then(r => expect(r.status).eq(200));
        });

        it('errors on an unknown host', () =>
            listComments({host: 'nonexistent.example.com', path: TEST_PATHS.home})
                .then(r => expectError(r, 403, 'unknown-host')));

        it('errors when neither domainId nor host is given', () =>
            listComments({path: TEST_PATHS.home})
                .then(r => expectError(r, 400, 'missing-prop-value', 'host')));

        it('rejects a missing path', () =>
            listComments({domainId: DOMAIN_ID})
                .then(r => expectValidationError(r)));
    });

    context('EmbedCommentCount', () => {

        before(cy.backendReset);

        [
            {
                name: 'using host',
                body: {host: DOMAINS.localhost.host},
            },
            {
                name: 'using domainId',
                body: {domainId: DOMAINS.localhost.id},
            },
        ]
            .forEach(test =>
                it(`returns comment counts for existing paths ${test.name}`, () =>
                    embedRequest('POST', 'comments/counts', {
                        origin: ORIGIN,
                        body:   {
                            ...test.body,
                            paths: [TEST_PATHS.home, TEST_PATHS.comments, TEST_PATHS.noComment, '/foo'],
                        },
                    })
                        .then(r => {
                            expect(r.status).eq(200);
                            expect(r.body.commentCounts).deep.eq({
                                [TEST_PATHS.home]:      16,
                                [TEST_PATHS.comments]:  1,
                                [TEST_PATHS.noComment]: 0,
                            });
                        })));

        it('rejects a request from a disallowed origin', () =>
            embedRequest('POST', 'comments/counts', {
                origin: 'http://evil.example.org',
                body:   {host: DOMAINS.localhost.host, paths: [TEST_PATHS.home]},
            })
                .then(r => expectError(
                    r, 403, 'domain-verification', 'failed check for origin host "evil.example.org"')));

        it('errors on an unknown host', () =>
            embedRequest('POST', 'comments/counts', {
                origin: ORIGIN,
                body:   {host: 'nonexistent.example.com', paths: [TEST_PATHS.home]},
            })
                .then(r => expectError(r, 403, 'unknown-host')));

        it('errors on an unknown domain ID', () =>
            embedRequest('POST', 'comments/counts', {
                origin: ORIGIN,
                body:   {domainId: UNKNOWN_ID, paths: [TEST_PATHS.home]},
            })
                .then(r => expectError(r, 404, 'not-found')));

        it('errors when neither domainId nor host is given', () =>
            embedRequest('POST', 'comments/counts', {origin: ORIGIN, body: {paths: [TEST_PATHS.home]}})
                .then(r => expectError(r, 400, 'missing-prop-value', 'host')));

        it('rejects an empty path list', () =>
            embedRequest('POST', 'comments/counts', {
                origin: ORIGIN,
                body:   {host: DOMAINS.localhost.host, paths: []},
            })
                .then(r => expectValidationError(r, 'body.paths in body should have at least 1 items')));

        it('rejects more than 32 paths', () =>
            embedRequest('POST', 'comments/counts', {
                origin: ORIGIN,
                body:   {
                    host:  DOMAINS.localhost.host,
                    paths: Array.from({length: 33}, (_, i) => `/page-${i}/`),
                },
            })
                .then(r => expectValidationError(r, 'body.paths in body should have at most 32 items')));
    });

    context('EmbedCommentGet', () => {

        before(cy.backendReset);

        it('returns a comment and its commenter', () =>
            embedRequest('GET', `comments/${COMMENT.comments.sticky}`)
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.comment).to.deep.include({
                        id:          COMMENT.comments.sticky,
                        pageId:      DOMAIN_PAGES.comments.id,
                        html:        '<p>This is a <b>root</b>, sticky comment</p>',
                        isSticky:    true,
                        isApproved:  true,
                        userCreated: USERS.anonymous.id,
                    });
                    expect(r.body.commenter).to.deep.include({
                        id:   USERS.anonymous.id,
                        name: USERS.anonymous.name,
                    });
                }));

        it('hides a pending comment from an anonymous user', () =>
            embedRequest('GET', `comments/${COMMENT.dynamic.pending}`)
                .then(r => expectError(r, 404, 'not-found')));

        it('returns a pending comment to a moderator', () =>
            commenterLogin(USERS.queen)
                .then(token => embedRequest('GET', `comments/${COMMENT.dynamic.pending}`, {token}))
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.comment).to.deep.include({
                        id:            COMMENT.dynamic.pending,
                        isPending:     true,
                        isApproved:    false,
                        pendingReason: 'Something is fishy here',
                    });
                }));

        it('hides a rejected comment', () =>
            embedRequest('GET', `comments/${COMMENT.dynamic.rejected}`)
                .then(r => expectError(r, 404, 'not-found')));

        it('hides a deleted comment', () =>
            embedRequest('GET', `comments/${COMMENT.dynamic.deleted}`)
                .then(r => expectError(r, 404, 'not-found')));

        it('errors on an unknown comment', () =>
            embedRequest('GET', `comments/${UNKNOWN_ID}`)
                .then(r => expectError(r, 404, 'not-found')));

        it('rejects a malformed comment ID', () =>
            embedRequest('GET', 'comments/not-a-uuid')
                .then(r => expectValidationError(r)));
    });

    context('EmbedCommentNew', () => {

        beforeEach(cy.backendReset);

        it('adds an unregistered comment, which lands in moderation', () =>
            embedRequest('PUT', 'comments', {
                body: {
                    domainId:     DOMAIN_ID,
                    path:         TEST_PATHS.comments,
                    unregistered: true,
                    authorName:   'Passer By',
                    markdown:     'Hello **world**',
                },
            })
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.comment).to.deep.include({
                        pageId:        DOMAIN_PAGES.comments.id,
                        markdown:      'Hello **world**',
                        html:          '<p>Hello <strong>world</strong></p>\n',
                        authorName:    'Passer By',
                        score:         0,
                        isSticky:      false,
                        isApproved:    false,
                        isPending:     true,
                        isDeleted:     false,
                        userCreated:   USERS.anonymous.id,
                        pendingReason: 'Domain policy requires moderation on comments by unregistered users',
                    });
                    expect(r.body.comment.id) .match(REGEXES.uuid);
                    expect(r.body.commenter.id).eq(USERS.anonymous.id);
                }));

        it('requires an author name when the domain says so', () => {
            cy.backendUpdateDomainConfig(DOMAIN_ID, {[DomainConfigKey.unregisteredRequireName]: true});
            embedRequest('PUT', 'comments', {
                body: {domainId: DOMAIN_ID, path: TEST_PATHS.comments, unregistered: true, markdown: 'Hi'},
            })
                .then(r => expectError(r, 400, 'missing-prop-value', 'authorName'));
        });

        it('adds an authenticated comment, approved right away', () =>
            commenterLogin(USERS.ace)
                .then(token => commentAdd(TEST_PATHS.comments, 'Ace was here', {token}))
                .then(c => {
                    expect(c).to.deep.include({
                        pageId:        DOMAIN_PAGES.comments.id,
                        markdown:      'Ace was here',
                        html:          '<p>Ace was here</p>\n',
                        isApproved:    true,
                        isPending:     false,
                        userCreated:   USERS.ace.id,
                        userModerated: USERS.ace.id,
                    });
                }));

        it('adds a reply to an existing comment', () =>
            commenterLogin(USERS.ace)
                .then(token => commentAdd(TEST_PATHS.comments, 'A reply', {token, parentId: COMMENT.comments.sticky}))
                .then(c => expect(c.parentId).eq(COMMENT.comments.sticky)));

        it('fails for an unauthenticated, non-unregistered comment', () =>
            embedRequest('PUT', 'comments', {
                body: {domainId: DOMAIN_ID, path: TEST_PATHS.comments, markdown: 'Hi'},
            })
                .then(r => expectError(r, 401, 'unauthenticated')));

        it('fails on a readonly page', () =>
            embedRequest('PUT', 'comments', {
                body: {domainId: DOMAIN_ID, path: TEST_PATHS.readonly, unregistered: true, markdown: 'Hi'},
            })
                .then(r => expectError(r, 403, 'page-readonly')));

        it('fails on a readonly domain', () =>
            embedRequest('PUT', 'comments', {
                body: {domainId: DOMAINS.frozen.id, path: '/frozen/', unregistered: true, markdown: 'Hi'},
            })
                .then(r => expectError(r, 403, 'domain-readonly')));

        it('fails for a readonly domain user', () =>
            commenterLogin(USERS.commenterThree)
                .then(token => embedRequest('PUT', 'comments', {
                    token,
                    body: {domainId: DOMAIN_ID, path: TEST_PATHS.comments, markdown: 'Hi'},
                }))
                .then(r => expectError(r, 403, 'user-readonly')));

        it('errors on an unknown domain', () =>
            embedRequest('PUT', 'comments', {
                body: {domainId: UNKNOWN_ID, path: TEST_PATHS.comments, unregistered: true, markdown: 'Hi'},
            })
                .then(r => expectError(r, 403, 'unknown-host')));

        it('errors on an unknown page', () =>
            embedRequest('PUT', 'comments', {
                body: {domainId: DOMAIN_ID, path: '/never/listed/', unregistered: true, markdown: 'Hi'},
            })
                .then(r => expectError(r, 404, 'not-found')));

        it('rejects a comment exceeding the maximum length', () =>
            embedRequest('PUT', 'comments', {
                body: {
                    domainId:     DOMAIN_ID,
                    path:         TEST_PATHS.comments,
                    unregistered: true,
                    markdown:     'x'.repeat(4097),
                },
            })
                .then(r => expectError(r, 422, 'comment-text-too-long')));

        it('rejects empty markdown', () =>
            embedRequest('PUT', 'comments', {
                body: {domainId: DOMAIN_ID, path: TEST_PATHS.comments, unregistered: true, markdown: ''},
            })
                .then(r => expectValidationError(r)));
    });

    context('EmbedCommentUpdate', () => {

        beforeEach(cy.backendReset);

        it('lets the author update their own comment', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token =>
                    commentAdd(TEST_PATHS.comments, 'Original', {token})
                        .then(c => embedRequest('PUT', `comments/${c.id}`, {token, body: {markdown: 'Updated *text*'}})))
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.comment).to.deep.include({
                        markdown:   'Updated *text*',
                        html:       '<p>Updated <em>text</em></p>\n',
                        userEdited: USERS.commenterTwo.id,
                    });
                    expect(r.body.comment.editedTime).match(/^\d{4}-/);
                }));

        it('lets a moderator update someone else\'s comment', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token => commentAdd(TEST_PATHS.comments, 'By Two', {token}))
                .then(c => commenterLogin(USERS.king)
                    .then(token => embedRequest('PUT', `comments/${c.id}`, {token, body: {markdown: 'By King now'}})))
                .then(r => {
                    expect(r.status)                  .eq(200);
                    expect(r.body.comment.markdown)   .eq('By King now');
                    expect(r.body.comment.userEdited) .eq(USERS.king.id);
                }));

        it('refuses to let a stranger update a comment', () =>
            commenterLogin(USERS.ace)
                .then(token => commentAdd(TEST_PATHS.comments, 'By Ace', {token}))
                .then(c => commenterLogin(USERS.commenterTwo)
                    .then(token => embedRequest('PUT', `comments/${c.id}`, {token, body: {markdown: 'Hacked'}})))
                .then(r => expectError(r, 403, 'not-allowed')));

        it('refuses when author editing is disabled', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token =>
                    commentAdd(TEST_PATHS.comments, 'Original', {token})
                        .then(c => {
                            cy.backendUpdateDomainConfig(DOMAIN_ID, {[DomainConfigKey.commentEditingAuthor]: false});
                            return embedRequest('PUT', `comments/${c.id}`, {token, body: {markdown: 'Updated'}});
                        }))
                .then(r => expectError(r, 403, 'not-allowed')));

        it('fails without a session header', () =>
            embedRequest('PUT', `comments/${COMMENT.comments.sticky}`, {body: {markdown: 'Hi'}})
                .then(r => expect(r.status).eq(401)));

        it('errors on an unknown comment', () =>
            commenterLogin(USERS.ace)
                .then(token => embedRequest('PUT', `comments/${UNKNOWN_ID}`, {token, body: {markdown: 'Hi'}}))
                .then(r => expectError(r, 404, 'not-found')));
    });

    context('EmbedCommentDelete', () => {

        beforeEach(cy.backendReset);

        it('lets the author delete their own comment', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token => commentAdd(TEST_PATHS.comments, 'Doomed', {token})
                    .then(c => embedRequest('DELETE', `comments/${c.id}`, {token})
                        .then(r => {
                            expect(r.status).eq(204);

                            // The comment is retained, but stripped of its text (the domain shows deleted comments)
                            return embedRequest('GET', `comments/${c.id}`);
                        })))
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.comment).to.deep.include({
                        isDeleted:   true,
                        userDeleted: USERS.commenterTwo.id,
                    });
                    expect(r.body.comment.markdown).undefined;
                    expect(r.body.comment.html)    .undefined;
                }));

        it('lets a moderator delete someone else\'s comment', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token => commentAdd(TEST_PATHS.comments, 'By Two', {token}))
                .then(c => commenterLogin(USERS.queen)
                    .then(token => embedRequest('DELETE', `comments/${c.id}`, {token})))
                .then(r => expect(r.status).eq(204)));

        it('refuses to let a stranger delete a comment', () =>
            commenterLogin(USERS.ace)
                .then(token => commentAdd(TEST_PATHS.comments, 'By Ace', {token}))
                .then(c => commenterLogin(USERS.commenterTwo)
                    .then(token => embedRequest('DELETE', `comments/${c.id}`, {token})))
                .then(r => expectError(r, 403, 'not-allowed')));

        it('refuses when author deletion is disabled', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token =>
                    commentAdd(TEST_PATHS.comments, 'Doomed', {token})
                        .then(c => {
                            cy.backendUpdateDomainConfig(DOMAIN_ID, {[DomainConfigKey.commentDeletionAuthor]: false});
                            return embedRequest('DELETE', `comments/${c.id}`, {token});
                        }))
                .then(r => expectError(r, 403, 'not-allowed')));

        it('fails without a session header', () =>
            embedRequest('DELETE', `comments/${COMMENT.comments.sticky}`)
                .then(r => expect(r.status).eq(401)));
    });

    context('EmbedCommentModerate', () => {

        beforeEach(cy.backendReset);

        it('lets a moderator approve a pending comment', () =>
            commenterLogin(USERS.king)
                .then(token =>
                    embedRequest('POST', `comments/${COMMENT.dynamic.pending}/moderate`, {token, body: {approve: true}})
                        .then(r => {
                            expect(r.status).eq(204);

                            // The moderator sees who approved the comment
                            return embedRequest('GET', `comments/${COMMENT.dynamic.pending}`, {token});
                        })
                        .then(r => {
                            expect(r.status).eq(200);
                            expect(r.body.comment).to.deep.include({
                                isPending:     false,
                                isApproved:    true,
                                userModerated: USERS.king.id,
                            });

                            // The comment is now visible to everyone
                            return embedRequest('GET', `comments/${COMMENT.dynamic.pending}`);
                        }))
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.comment).to.deep.include({isPending: false, isApproved: true});
                    // A non-moderator doesn't get to know who moderated the comment
                    expect(r.body.comment.userModerated).undefined;
                }));

        it('lets a moderator reject a comment', () =>
            commenterLogin(USERS.king)
                .then(token =>
                    embedRequest('POST', `comments/${COMMENT.comments.sticky}/moderate`, {token, body: {approve: false}})
                        .then(r => {
                            expect(r.status).eq(204);

                            // The rejected comment is hidden from anonymous users
                            return embedRequest('GET', `comments/${COMMENT.comments.sticky}`);
                        }))
                .then(r => expectError(r, 404, 'not-found')));

        it('refuses a non-moderator', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token => embedRequest(
                    'POST', `comments/${COMMENT.dynamic.pending}/moderate`, {token, body: {approve: true}}))
                .then(r => expectError(r, 403, 'not-moderator')));

        it('fails without a session header', () =>
            embedRequest('POST', `comments/${COMMENT.dynamic.pending}/moderate`, {body: {approve: true}})
                .then(r => expect(r.status).eq(401)));

        it('rejects a missing approve flag', () =>
            commenterLogin(USERS.king)
                .then(token => embedRequest('POST', `comments/${COMMENT.dynamic.pending}/moderate`, {token, body: {}}))
                .then(r => expectValidationError(r)));
    });

    context('EmbedCommentSticky', () => {

        beforeEach(cy.backendReset);

        it('lets a moderator toggle stickiness of a root comment', () =>
            commenterLogin(USERS.king)
                .then(token =>
                    // Unstick the seeded sticky comment
                    embedRequest('POST', `comments/${COMMENT.comments.sticky}/sticky`, {token, body: {sticky: false}})
                        .then(r => {
                            expect(r.status).eq(204);
                            return embedRequest('GET', `comments/${COMMENT.comments.sticky}`);
                        })
                        .then(r => {
                            expect(r.body.comment.isSticky).false;

                            // Stick it back
                            return embedRequest('POST', `comments/${COMMENT.comments.sticky}/sticky`, {token, body: {sticky: true}});
                        })
                        .then(r => {
                            expect(r.status).eq(204);
                            return embedRequest('GET', `comments/${COMMENT.comments.sticky}`);
                        }))
                .then(r => expect(r.body.comment.isSticky).true));

        it('refuses a non-root comment', () =>
            commenterLogin(USERS.king)
                .then(token => embedRequest(
                    'POST', `comments/${COMMENT.dynamic.pending}/sticky`, {token, body: {sticky: true}}))
                .then(r => expectError(r, 400, 'no-root-comment')));

        it('refuses a non-moderator', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token => embedRequest('POST', `comments/${COMMENT.comments.sticky}/sticky`, {token, body: {sticky: false}}))
                .then(r => expectError(r, 403, 'not-moderator')));

        it('fails without a session header', () =>
            embedRequest('POST', `comments/${COMMENT.comments.sticky}/sticky`, {body: {sticky: false}})
                .then(r => expect(r.status).eq(401)));
    });

    context('EmbedCommentVote', () => {

        beforeEach(cy.backendReset);

        it('applies up-, down- and zero votes', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token =>
                    embedRequest('POST', `comments/${COMMENT.dynamic.root}/vote`, {token, body: {direction: 1}})
                        .then(r => {
                            expect(r.status)    .eq(200);
                            expect(r.body.score).eq(66);
                            return embedRequest(
                                'POST', `comments/${COMMENT.dynamic.root}/vote`, {token, body: {direction: -1}});
                        })
                        .then(r => {
                            expect(r.status)    .eq(200);
                            expect(r.body.score).eq(64);
                            return embedRequest(
                                'POST', `comments/${COMMENT.dynamic.root}/vote`, {token, body: {direction: 0}});
                        }))
                .then(r => {
                    expect(r.status)    .eq(200);
                    expect(r.body.score).eq(65);
                }));

        it('refuses a vote for an own comment', () =>
            commenterLogin(USERS.ace)
                .then(token => embedRequest(
                    'POST', `comments/${COMMENT.dynamic.root}/vote`, {token, body: {direction: 1}}))
                .then(r => expectError(r, 403, 'self-vote')));

        it('refuses when voting is disabled for the domain', () => {
            cy.backendUpdateDomainConfig(DOMAIN_ID, {[DomainConfigKey.enableCommentVoting]: false});
            commenterLogin(USERS.commenterTwo)
                .then(token => embedRequest(
                    'POST', `comments/${COMMENT.dynamic.root}/vote`, {token, body: {direction: 1}}))
                .then(r => expectError(r, 403, 'feature-disabled', 'comment voting'));
        });

        it('rejects an invalid direction', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token => embedRequest(
                    'POST', `comments/${COMMENT.dynamic.root}/vote`, {token, body: {direction: 2}}))
                .then(r => expectValidationError(r, 'body.direction in body should be one of [-1 0 1]')));

        it('fails without a session header', () =>
            embedRequest('POST', `comments/${COMMENT.dynamic.root}/vote`, {body: {direction: 1}})
                .then(r => expect(r.status).eq(401)));
    });

    context('EmbedCommentPreview', () => {

        beforeEach(cy.backendReset);

        const markdown = '# Title\n\n' +
            'Some *emphasis*, a [link](https://example.com) and an image ![img](https://example.com/i.png)\n\n' +
            '| a | b |\n|---|---|\n| 1 | 2 |';

        it('renders markdown into HTML', () =>
            embedRequest('POST', 'comments/preview', {body: {domainId: DOMAIN_ID, markdown}})
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.html).eq(
                        '<h1>Title</h1>\n' +
                        '<p>Some <em>emphasis</em>, a ' +
                            '<a href="https://example.com" rel="nofollow noopener" target="_blank">link</a> ' +
                            'and an image <img src="https://example.com/i.png" alt="img"></p>\n' +
                        '<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n' +
                        '<tbody>\n<tr>\n<td>1</td>\n<td>2</td>\n</tr>\n</tbody>\n</table>\n');
                }));

        it('honours the domain markdown settings', () => {
            cy.backendUpdateDomainConfig(DOMAIN_ID, {
                [DomainConfigKey.markdownLinksEnabled]:  false,
                [DomainConfigKey.markdownImagesEnabled]: false,
                [DomainConfigKey.markdownTablesEnabled]: false,
            });
            embedRequest('POST', 'comments/preview', {body: {domainId: DOMAIN_ID, markdown}})
                .then(r => {
                    expect(r.status).eq(200);
                    expect(r.body.html).eq(
                        '<h1>Title</h1>\n' +
                        '<p>Some <em>emphasis</em>, a link and an image </p>\n' +
                        '<p>| a | b |<br>\n|---|---|<br>\n| 1 | 2 |</p>\n');
                });
        });

        it('rejects empty markdown', () =>
            embedRequest('POST', 'comments/preview', {body: {domainId: DOMAIN_ID, markdown: ''}})
                .then(r => expectValidationError(r)));

        it('rejects a malformed domain ID', () =>
            embedRequest('POST', 'comments/preview', {body: {domainId: 'not-a-uuid', markdown: 'Hi'}})
                .then(r => expectValidationError(r)));
    });

    context('EmbedPageUpdate', () => {

        beforeEach(cy.backendReset);

        it('lets a moderator make a page readonly and back', () =>
            commenterLogin(USERS.king)
                .then(token =>
                    embedRequest('PUT', `page/${DOMAIN_PAGES.comments.id}`, {token, body: {isReadonly: true}})
                        .then(r => {
                            expect(r.status).eq(204);

                            // No new comments are accepted anymore
                            return embedRequest('PUT', 'comments', {
                                token,
                                body: {domainId: DOMAIN_ID, path: TEST_PATHS.comments, markdown: 'Hi'},
                            });
                        })
                        .then(r => {
                            expectError(r, 403, 'page-readonly');

                            // The page info reflects the new state
                            return embedRequest('POST', 'comments', {
                                origin: ORIGIN,
                                body:   {domainId: DOMAIN_ID, path: TEST_PATHS.comments},
                            });
                        })
                        .then(r => {
                            expect(r.body.pageInfo.isPageReadonly).true;

                            // Lift the readonly flag again
                            return embedRequest(
                                'PUT', `page/${DOMAIN_PAGES.comments.id}`, {token, body: {isReadonly: false}});
                        })
                        .then(r => {
                            expect(r.status).eq(204);
                            return commentAdd(TEST_PATHS.comments, 'Comments are back', {token});
                        }))
                .then(c => expect(c.markdown).eq('Comments are back')));

        it('refuses a non-moderator', () =>
            commenterLogin(USERS.commenterTwo)
                .then(token => embedRequest(
                    'PUT', `page/${DOMAIN_PAGES.comments.id}`, {token, body: {isReadonly: true}}))
                .then(r => expectError(r, 403, 'not-moderator')));

        it('fails without a session header', () =>
            embedRequest('PUT', `page/${DOMAIN_PAGES.comments.id}`, {body: {isReadonly: true}})
                .then(r => expect(r.status).eq(401)));

        it('errors on an unknown page', () =>
            commenterLogin(USERS.king)
                .then(token => embedRequest('PUT', `page/${UNKNOWN_ID}`, {token, body: {isReadonly: true}}))
                .then(r => expectError(r, 404, 'not-found')));

        it('rejects a missing isReadonly flag', () =>
            commenterLogin(USERS.king)
                .then(token => embedRequest('PUT', `page/${DOMAIN_PAGES.comments.id}`, {token, body: {}}))
                .then(r => expectValidationError(r)));
    });
});
