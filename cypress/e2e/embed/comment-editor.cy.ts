import { DomainConfigKey, DOMAINS, TEST_PATHS, USERS } from '../../support/cy-utils';
import { EmbedPage } from '../../support/page-objects/embed.page';

context('Comment Editor', () => {

    const domainId = DOMAINS.localhost.id;

    context('comment editing', () => {

        const addUnregisteredComments = (clickUnregistered: boolean, authorName?: string) => {
            // Submit a root comment. First time a Login dialog may appear
            EmbedPage.addComment(undefined, 'This is also a root', clickUnregistered, authorName);

            // New comment is added, in the Pending state since anonymous comments are to be moderated
            cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky', 'pending').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                  pending: false
                - author: ${authorName ?? 'Anonymous'}
                  subtitle: just now
                  html: <p>This is also a root</p>
                  score: 0
                  sticky: false
                  pending: true
                `);

            // Add a reply: no login dialog will appear second time
            EmbedPage.addComment('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'A reply here!', false, authorName);

            // New comment is added, also in the Pending state
            cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky', 'pending').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                  pending: false
                  children:
                  - author: ${authorName ?? 'Anonymous'}
                    subtitle: just now
                    html: <p>A reply here!</p>
                    score: 0
                    sticky: false
                    pending: true
                - author: ${authorName ?? 'Anonymous'}
                  subtitle: just now
                  html: <p>This is also a root</p>
                  score: 0
                  sticky: false
                  pending: true
                `);
        };

        beforeEach(cy.backendReset);

        it('can be entered and canceled, keeping draft', () => {
            // Visit the page as anonymous
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Verify comments
            cy.commentTree().should('have.length', 1);

            // Click the placeholder, the editor should be inserted
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.addCommentHost().should('have.class', 'comentario-editor-inserted');
            EmbedPage.editorForm().should('be.visible');
            EmbedPage.editorTextarea().should('be.focused').and('have.value', '')
                // Type some text, then press Esc, and the editor's gone
                .type('Hi there{esc}');
            EmbedPage.editorForm().should('not.exist');
            EmbedPage.addCommentHost().should('not.have.class', 'comentario-editor-inserted');

            // Still one comment
            cy.commentTree().should('have.length', 1);
            cy.testSiteVerifyNumComments(1);

            // Open the editor by clicking it: the value is kept as a draft
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorTextarea().should('be.focused').and('have.value', 'Hi there');

            // Test validation: try to submit an empty comment
            EmbedPage.editorTextarea().clear()
                .type('{ctrl+enter}')
                    .should('have.class', 'comentario-touched')
                    .should('match', ':invalid')
                    .should('not.match', ':valid')
                // Type in some text
                .type('Hey')
                    .should('not.match', ':invalid')
                    .should('match', ':valid');

            // Click on Cancel, the editor is gone again
            EmbedPage.editorBtnCancel().click();
            EmbedPage.editorForm().should('not.exist');
            EmbedPage.addCommentHost().should('not.have.class', 'comentario-editor-inserted');

            // Still one comment
            cy.commentTree().should('have.length', 1);
            cy.testSiteVerifyNumComments(1);

            // Reopen the editor
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorTextarea().should('be.focused').and('have.value', 'Hey').type('-hey');

            // Wait to let a (debounced) text change event to come through
            cy.wait(600);

            // Reload the page, reenter the editor: the draft text is still there
            cy.reload();
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorTextarea().should('be.focused').and('have.value', 'Hey-hey');

            // Click on a Reply button: the draft text is in the reply editor
            EmbedPage.commentToolbarButton('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'Reply').click();
            EmbedPage.editorTextarea().should('be.focused').and('have.value', 'Hey-hey')
                .setValue('How \'bout that?')
                .type('{esc}');

            // Reenter the root editor: it has taken the draft over
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorTextarea().should('have.value', 'How \'bout that?');
        });

        context('submission', () => {

            beforeEach(() => {
                // Open the test page
                cy.testSiteLoginViaApi(USERS.commenterOne, TEST_PATHS.comments);
                cy.testSiteVerifyLayout();
            });

            it('disables controls while submitting', () => {
                // Simulate a slow API response
                cy.intercept(
                    {method: 'PUT', url: '/api/embed/comments'},
                    req => req.continue(res => void res.setDelay(2000))).as('apiComments');

                // Add a comment
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorForm().should('be.visible');
                EmbedPage.editorTextarea().should('be.focused').setValue('Let\'s wait').type('{ctrl+enter}');

                // All controls should be disabled now
                EmbedPage.editorToolbar()   .should('have.class', 'comentario-disabled');
                EmbedPage.editorTextarea()  .should('be.disabled');
                EmbedPage.editorBtnCancel() .should('be.disabled');
                EmbedPage.editorBtnPreview().should('be.disabled');
                EmbedPage.editorBtnSubmit() .should('be.disabled');

                // Wait for the request to finish: the editor's gone
                cy.wait('@apiComments');
                EmbedPage.editorForm().should('not.exist');
            });

            it('re-enables controls on failure', () => {
                // Simulate an API failure
                cy.intercept({method: 'PUT', url: '/api/embed/comments'}, {forceNetworkError: true}).as('apiComments');

                // Add a comment
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorForm().should('be.visible');
                EmbedPage.editorTextarea().should('be.focused')
                    .setValue('About to crash').type('{ctrl+enter}');

                // Wait for the request to finish
                cy.wait('@apiComments');

                // There's an error notice
                cy.testSiteCheckMessage('Error: Unknown error.', false);

                // The editor's still there and all controls re-enabled
                EmbedPage.editorToolbar()   .should('not.have.class', 'comentario-disabled');
                EmbedPage.editorTextarea()  .should('be.enabled').and('have.value', 'About to crash');
                EmbedPage.editorBtnCancel() .should('be.enabled');
                EmbedPage.editorBtnPreview().should('be.enabled');
                EmbedPage.editorBtnSubmit() .should('be.enabled');

                // Wait to let a (debounced) text change event to come through
                cy.wait(600);

                // Reload and see the draft is still there
                cy.reload();
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorTextarea().should('have.value', 'About to crash');
            });

            it('cleans the saved draft after a successful submission', () => {
                // Type a comment and let the debounced text-change event store it as a draft
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorTextarea().should('be.focused').setValue('Draft to submit');

                // Wait to let the (debounced) text change event through, then verify the draft got persisted to storage
                cy.wait(600);
                cy.window().its('localStorage')
                    .invoke('getItem', 'comentario_editor').should('contain', 'Draft to submit');

                // Submit the comment: it's added and the editor's gone
                EmbedPage.editorBtnSubmit().should('have.text', 'Add Comment').click();
                EmbedPage.editorForm().should('not.exist');
                cy.testSiteVerifyNumComments(2);
                cy.commentTree('html', 'author').should('yamlMatch',
                    // language=yaml
                    `
                    - author: Anonymous
                      html: <p>This is a <b>root</b>, sticky comment</p>
                    - author: Commenter One
                      html: <p>Draft to submit</p>
                    `);

                // The draft has been cleaned from the local storage
                cy.window().its('localStorage')
                    .invoke('getItem', 'comentario_editor').should('not.contain', 'Draft to submit');

                // Reopening the editor shows an empty textarea (no leftover draft)
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorTextarea().should('be.focused').and('have.value', '');
                EmbedPage.editorBtnCancel().click();

                // Reload the page and reopen the editor: still no draft
                cy.reload();
                cy.testSiteVerifyLayout({numComments: 2});
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorTextarea().should('be.focused').and('have.value', '');
            });

            it('cleans the shared page draft after submitting a reply', () => {
                // Type a draft in the root editor and let it get stored
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorTextarea().should('be.focused').setValue('Shared page draft');

                // Wait to let the (debounced) text change event through, then verify the draft got persisted to storage
                cy.wait(600);
                cy.window().its('localStorage')
                    .invoke('getItem', 'comentario_editor').should('contain', 'Shared page draft');

                // Open a reply editor: it picks up the same page-level draft
                EmbedPage.commentToolbarButton('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'Reply').click();
                EmbedPage.editorTextarea().should('be.focused').and('have.value', 'Shared page draft')
                    .setValue('An actual reply');

                // Submit the reply: it's added and the editor's gone
                EmbedPage.editorBtnSubmit().should('have.text', 'Add Comment').click();
                EmbedPage.editorForm().should('not.exist');
                cy.testSiteVerifyNumComments(2);

                // The page-level draft is cleaned: the storage keeps neither the reply nor the original draft text
                cy.window().its('localStorage')
                    .invoke('getItem', 'comentario_editor').should(s => {
                        expect(s).not.to.contain('An actual reply');
                        expect(s).not.to.contain('Shared page draft');
                    });

                // Reopening the root editor shows an empty textarea (no leftover draft)
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorTextarea().should('be.focused').and('have.value', '');
            });
        });

        context('without registration', () => {

            it('submits anonymous comment, confirming in Login dialog', () => {
                cy.testSiteVisit(TEST_PATHS.comments);
                cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
                addUnregisteredComments(true);
                cy.testSiteVerifyNumComments(3);
            });

            it('submits anonymous comment, skipping Login dialog', () => {
                // Turn off the login dialog for unauthenticated user
                cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.showLoginForUnauth]: false});

                // Submit a comment: no login dialog expected and the comment is added right away
                cy.testSiteVisit(TEST_PATHS.comments);
                cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
                addUnregisteredComments(false);
                cy.testSiteVerifyNumComments(3);
            });

            it('submits comment with a name', () => {
                cy.testSiteVisit(TEST_PATHS.comments);
                cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
                addUnregisteredComments(true, 'Bambarbia Kirgudu');
                cy.testSiteVerifyNumComments(3);
            });

            it('submits comment with a name when only unregistered is enabled', () => {
                // Allow only anonymous comments
                cy.backendPatchDomain(domainId, {authLocal: false, authSso: false});
                cy.backendUpdateDomainIdps(domainId, []);

                // Visit the page as anonymous
                cy.testSiteVisit(TEST_PATHS.comments);
                cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
                addUnregisteredComments(true, 'Bambarbia Kirgudu');
                cy.testSiteVerifyNumComments(3);
            });

            it('requires a name when configured', () => {
                // Require a name for unregistered commenters
                cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.unregisteredRequireName]: true});

                cy.testSiteVisit(TEST_PATHS.comments);
                cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

                // Enter a comment and submit to bring up the Login dialog
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorForm().should('be.visible');
                EmbedPage.editorTextarea().should('be.focused').setValue('No name yet');
                EmbedPage.editorBtnSubmit().click();

                // The unregistered form requires a name: submitting without one keeps the dialog and adds no comment
                EmbedPage.dialog().find('#comentario-unregistered-form').as('unregForm').should('be.visible');
                cy.get('@unregForm').find('input[name=userName]').should('have.attr', 'required');
                cy.get('@unregForm').find('button[type=submit]').click();
                EmbedPage.dialog().should('be.visible');
                cy.testSiteVerifyNumComments(1);

                // Entering a name lets the comment through
                cy.get('@unregForm').find('input[name=userName]').setValue('Bambarbia Kirgudu');
                cy.get('@unregForm').find('button[type=submit]').click();
                cy.testSiteVerifyNumComments(2);
            });

            it('cleans the saved draft after an unregistered submission', () => {
                cy.testSiteVisit(TEST_PATHS.comments);
                cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

                // Type a comment and let it get stored as a draft
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorForm().should('be.visible');
                EmbedPage.editorTextarea().should('be.focused').setValue('Anon draft');
                cy.wait(600);
                cy.window().its('localStorage')
                    .invoke('getItem', 'comentario_editor').should('contain', 'Anon draft');

                // Submit the comment, confirming as unregistered in the Login dialog
                EmbedPage.editorBtnSubmit().should('have.text', 'Add Comment').click();
                EmbedPage.dialog().find('#comentario-unregistered-form').should('be.visible')
                    .find('button[type=submit]').click();
                cy.testSiteVerifyNumComments(2);

                // The draft is cleaned from the local storage
                cy.window().its('localStorage')
                    .invoke('getItem', 'comentario_editor').should('not.contain', 'Anon draft');

                // Reopening the editor shows an empty textarea (no leftover draft)
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorTextarea().should('be.focused').and('have.value', '');
            });

            it('allows to preview comment text', () => {
                // Visit the page as anonymous
                cy.testSiteVisit(TEST_PATHS.comments);
                cy.testSiteVerifyLayout({anonymous: true});

                // Open editor and add text
                const text = '## Apples and oranges\n\n' +
                    '* Apples\n' +
                    '* Oranges\n\n' +
                    '```bash\n' +
                    'echo "I\'m a code block"\n' +
                    '```';
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorForm().should('be.visible');
                EmbedPage.editorTextarea().should('be.focused').setValue(text);
                EmbedPage.editorBtnPreview().should('have.attr', 'aria-pressed', 'false');

                // Click on "Preview"
                EmbedPage.editorBtnPreview().click()
                    .should('have.class', 'comentario-btn-active')
                    .and('have.attr', 'aria-pressed', 'true');

                // The toolbar is disabled, the textarea is gone and a preview pane is visible
                EmbedPage.editorToolbar()
                    .should('have.class', 'comentario-disabled')
                    .and('not.have.attr', 'aria-disabled');
                EmbedPage.editorToolbar().find('button, a')
                    .should('have.attr', 'aria-disabled', 'true');
                EmbedPage.editorToolbar().find('button, a')
                    .should('have.attr', 'tabindex', '-1');
                EmbedPage.editorTextarea().should('not.be.visible');
                EmbedPage.editorPreview().should('be.visible')
                    .invoke('html').should('eq',
                        '<h2>Apples and oranges</h2>\n' +
                        '<ul>\n' +
                        '<li>Apples</li>\n' +
                        '<li>Oranges</li>\n' +
                        '</ul>\n' +
                        '<pre><code>echo "I\'m a code block"\n</code></pre>\n');

                // Deactivate the preview: the editor's back and the preview gone
                EmbedPage.editorBtnPreview().click()
                    .should('not.have.class', 'comentario-btn-active')
                    .and('have.attr', 'aria-pressed', 'false');
                EmbedPage.editorToolbar()
                    .should('not.have.class', 'comentario-disabled');
                EmbedPage.editorToolbar().find('button, a').should('not.have.attr', 'aria-disabled');
                EmbedPage.editorToolbar().find('[tabindex="0"]').should('have.length', 1);
                EmbedPage.editorPreview() .should('not.be.visible');
                EmbedPage.editorTextarea().should('be.visible').and('be.focused').and('have.value', text);
            });
        });

        it('submits non-anonymous comment', () => {
            // Visit the page as commenter
            cy.testSiteLoginViaApi(USERS.commenterOne, TEST_PATHS.comments);
            cy.testSiteVerifyLayout({numComments: 1});

            // Submit a root comment
            EmbedPage.addComment(undefined, 'Here goes', false);

            // New comment is added, NOT in the Pending state
            cy.testSiteVerifyNumComments(2);
            cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky', 'pending').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                  pending: false
                - author: Commenter One
                  subtitle: just now
                  html: <p>Here goes</p>
                  score: 0
                  sticky: false
                  pending: false
                `);

            // Add a reply
            EmbedPage.addComment('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'A reply *here*!', false);

            // New comment is added, also not in the Pending state
            cy.testSiteVerifyNumComments(3);
            cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky', 'pending').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                  pending: false
                  children:
                  - author: Commenter One
                    subtitle: just now
                    html: <p>A reply <em>here</em>!</p>
                    score: 0
                    sticky: false
                    pending: false
                - author: Commenter One
                  subtitle: just now
                  html: <p>Here goes</p>
                  score: 0
                  sticky: false
                  pending: false
                `);
        });

        it('limits comment length', () => {
            // Visit the page as commenter
            cy.testSiteLoginViaApi(USERS.commenterOne, TEST_PATHS.comments);

            // Make predefined-length strings
            const x4094  = 'x '.repeat(2047);
            const x139   = 'ab '.repeat(46) + 'c';
            const x99999 = '9 letters'.repeat(11_111);

            const postComment = (text: string, extraChars: string, wantLength: number, numBefore: number, numAfter: number) => {
                cy.testSiteVerifyLayout({numComments: numBefore});
                EmbedPage.addCommentPlaceholder().click();
                EmbedPage.editorTextarea().setValue(text).type(extraChars)
                    .invoke('val').should('have.length', wantLength);
                EmbedPage.editorTextarea().type('{ctrl+enter}');
                cy.testSiteVerifyNumComments(numAfter);
            };

            // Input 4097 chars: the input is capped at 4096
            postComment(x4094, 'abc', 4096, 1, 2);
            cy.commentTree('html', 'author').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                - author: Commenter One
                  html: <p>${x4094}ab</p>
                `);

            // Lower the limit of the comment length
            cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.maxCommentLength]: 140});
            cy.reload();

            // Input 141 chars: the input is capped at 140
            postComment(x139, 'xyz', 140, 2, 3);
            cy.commentTree('html', 'author').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                - author: Commenter One
                  html: <p>${x4094}ab</p>
                - author: Commenter One
                  html: <p>${x139}x</p>
                `);

            // Now raise the limit
            cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.maxCommentLength]: 100_000});
            cy.reload();

            // Input 100K+1 chars: the input is capped at 100K
            postComment(x99999, 'qwe', 100_000, 3, 4);
            cy.commentTree('html', 'author').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                - author: Commenter One
                  html: <p>${x4094}ab</p>
                - author: Commenter One
                  html: <p>${x139}x</p>
                - author: Commenter One
                  html: <p>${x99999}q</p>
                `);

            // Stress test: raise the limit to the maximum 1M, and submit a comment directly via API
            const s1M = 'abcdefghi '.repeat(104_857) + '123456';
            cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.maxCommentLength]: 1_048_576});
            cy.commentAddViaApi(domainId, TEST_PATHS.comments, null, s1M);

            // Don't need to reload because of the Live Update
            cy.testSiteVerifyNumComments(5);
            cy.commentTree('html', 'author').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                - author: Commenter One
                  html: <p>${x4094}ab</p>
                - author: Commenter One
                  html: <p>${x139}x</p>
                - author: Commenter One
                  html: <p>${x99999}q</p>
                - author: Commenter One
                  html: <p>${s1M}</p>
                `);
        });
    });

    context('toolbar', () => {

        const tblBody = '\n|---------|---------|\n| Text    | Text    |\n';

        /**
         * Return a regex matching the markup of a rendered spoiler block wrapping the given body content. It has to be
         * a regex because the toggle button and both element IDs are generated on the client side, the IDs randomly.
         */
        const spoilerHtml = (body: string) => new RegExp(
            '^<div class="comentario-spoiler" id="(comentario-spoiler-\\w*)">' +
                '<button class="[\\w -]+comentario-spoiler-toggle" type="button" aria-expanded="false" ' +
                    'aria-controls="\\1-body">' +
                    '<svg[^>]*>.*</svg>Hidden text' +
                '</button>' +
                '<div class="comentario-spoiler-body" id="\\1-body">' + body + '</div>' +
            '</div>$');

        const buttonTests = {
            'Bold' : [
                {in: '',         sel: [0],    want: '**text**',                              wantSel: [2, 6],  wantHtml: '<p><strong>text</strong></p>'},
                {in: 'foo',      sel: [0],    want: '**text**foo',                           wantSel: [2, 6],  wantHtml: '<p><strong>text</strong>foo</p>'},
                {in: 'foo',      sel: [2, 2], want: 'fo**text**o',                           wantSel: [4, 8],  wantHtml: '<p>fo<strong>text</strong>o</p>'},
                {in: 'foo',      sel: [0, 3], want: '**foo**',                               wantSel: [7, 7],  wantHtml: '<p><strong>foo</strong></p>'},
            ],
            'Italic' : [
                {in: '',         sel: [0],    want: '*text*',                                wantSel: [1, 5],  wantHtml: '<p><em>text</em></p>'},
                {in: 'foo',      sel: [0],    want: '*text*foo',                             wantSel: [1, 5],  wantHtml: '<p><em>text</em>foo</p>'},
                {in: 'foo',      sel: [2, 2], want: 'fo*text*o',                             wantSel: [3, 7],  wantHtml: '<p>fo<em>text</em>o</p>'},
                {in: 'foo',      sel: [0, 3], want: '*foo*',                                 wantSel: [5, 5],  wantHtml: '<p><em>foo</em></p>'},
            ],
            'Strikethrough' : [
                {in: '',         sel: [0],    want: '~~text~~',                              wantSel: [2, 6],  wantHtml: '<p><del>text</del></p>'},
                {in: 'foo',      sel: [0],    want: '~~text~~foo',                           wantSel: [2, 6],  wantHtml: '<p><del>text</del>foo</p>'},
                {in: 'foo',      sel: [2, 2], want: 'fo~~text~~o',                           wantSel: [4, 8],  wantHtml: '<p>fo<del>text</del>o</p>'},
                {in: 'foo',      sel: [0, 3], want: '~~foo~~',                               wantSel: [7, 7],  wantHtml: '<p><del>foo</del></p>'},
            ],
            'Link' : [
                {in: '',         sel: [0],    want: '[text](https://example.com)',           wantSel: [1, 5],  wantHtml: '<p><a href="https://example.com" rel="nofollow noopener" target="_blank">text</a></p>'},
                {in: 'bar',      sel: [0],    want: '[text](https://example.com)bar',        wantSel: [1, 5],  wantHtml: '<p><a href="https://example.com" rel="nofollow noopener" target="_blank">text</a>bar</p>'},
                {in: 'bar',      sel: [2, 2], want: 'ba[text](https://example.com)r',        wantSel: [3, 7], wantHtml: '<p>ba<a href="https://example.com" rel="nofollow noopener" target="_blank">text</a>r</p>'},
                {in: 'bar',      sel: [0, 3], want: '[bar](https://example.com)',            wantSel: [6, 25], wantHtml: '<p><a href="https://example.com" rel="nofollow noopener" target="_blank">bar</a></p>'},
            ],
            'Quote' : [
                {in: '',         sel: [0],    want: '> ',                                    wantSel: [2, 2],  wantHtml: '<blockquote></blockquote>'},
                {in: 'zip',      sel: [0],    want: '> zip',                                 wantSel: [2, 2],  wantHtml: '<blockquote><p>zip</p></blockquote>'},
                {in: 'zip',      sel: [2, 2], want: '> zip',                                 wantSel: [4, 4],  wantHtml: '<blockquote><p>zip</p></blockquote>'},
                {in: 'zip',      sel: [3, 3], want: '> zip',                                 wantSel: [5, 5],  wantHtml: '<blockquote><p>zip</p></blockquote>'},
                {in: 'zip',      sel: [1, 2], want: '> zip',                                 wantSel: [3, 3],  wantHtml: '<blockquote><p>zip</p></blockquote>'},
                {in: 'zip',      sel: [0, 3], want: '> zip',                                 wantSel: [2, 2],  wantHtml: '<blockquote><p>zip</p></blockquote>'},
                {in: 'zip\nrar', sel: [0, 3], want: '> zip\nrar',                            wantSel: [2, 2],  wantHtml: '<blockquote><p>zip<br>rar</p></blockquote>'},
                {in: 'zip\nrar', sel: [0, 7], want: '> zip\n> rar',                          wantSel: [2, 2],  wantHtml: '<blockquote><p>zip<br>rar</p></blockquote>'},
                {in: 'zip\nrar', sel: [1, 5], want: '> zip\n> rar',                          wantSel: [3, 3],  wantHtml: '<blockquote><p>zip<br>rar</p></blockquote>'},
            ],
            'Code' : [
                {in: '',         sel: [0],    want: '`text`',                                wantSel: [1, 5],  wantHtml: '<p><code>text</code></p>'},
                {in: 'var',      sel: [0],    want: '`text`var',                             wantSel: [1, 5],  wantHtml: '<p><code>text</code>var</p>'},
                {in: 'var',      sel: [2, 2], want: 'va`text`r',                             wantSel: [3, 7],  wantHtml: '<p>va<code>text</code>r</p>'},
                {in: 'var',      sel: [0, 3], want: '`var`',                                 wantSel: [5, 5],  wantHtml: '<p><code>var</code></p>'},
            ],
            'Hidden text' : [
                {in: '',         sel: [0],    want: '>! ',                                  wantSel: [3, 3],  wantHtml: spoilerHtml('')},
                {in: 'zip',      sel: [0],    want: '>! zip',                               wantSel: [3, 3],  wantHtml: spoilerHtml('<p>zip</p>')},
                {in: 'zip',      sel: [2, 2], want: '>! zip',                               wantSel: [5, 5],  wantHtml: spoilerHtml('<p>zip</p>')},
                {in: 'zip',      sel: [3, 3], want: '>! zip',                               wantSel: [6, 6],  wantHtml: spoilerHtml('<p>zip</p>')},
                {in: 'zip',      sel: [1, 2], want: '>! zip',                               wantSel: [4, 4],  wantHtml: spoilerHtml('<p>zip</p>')},
                {in: 'zip',      sel: [0, 3], want: '>! zip',                               wantSel: [3, 3],  wantHtml: spoilerHtml('<p>zip</p>')},
                {in: 'zip\nrar', sel: [0, 3], want: '>! zip\nrar',                          wantSel: [3, 3],  wantHtml: spoilerHtml('<p>zip<br>rar</p>')},
                {in: 'zip\nrar', sel: [0, 7], want: '>! zip\n>! rar',                       wantSel: [3, 3],  wantHtml: spoilerHtml('<p>zip<br>rar</p>')},
                {in: 'zip\nrar', sel: [1, 5], want: '>! zip\n>! rar',                       wantSel: [4, 4],  wantHtml: spoilerHtml('<p>zip<br>rar</p>')},
            ],
            'Image' : [
                {in: '',         sel: [0],    want: '![](https://example.com/image.png)',    wantSel: [4, 33], wantHtml: '<p><img src="https://example.com/image.png" alt=""></p>'},
                {in: 'bar',      sel: [0],    want: '![](https://example.com/image.png)bar', wantSel: [4, 33], wantHtml: '<p><img src="https://example.com/image.png" alt="">bar</p>'},
                {in: 'bar',      sel: [2, 2], want: 'ba![](https://example.com/image.png)r', wantSel: [6, 35], wantHtml: '<p>ba<img src="https://example.com/image.png" alt="">r</p>'},
                {in: 'bar',      sel: [0, 3], want: '![](bar)',                              wantSel: [8, 8],  wantHtml: '<p><img src="bar" alt=""></p>'},
            ],
            'Table' : [
                {in: '',         sel: [0],    want: '\n| Heading | Heading |'+tblBody,       wantSel: [3, 10], wantHtml: '<table><thead><tr><th>Heading</th><th>Heading</th></tr></thead><tbody><tr><td>Text</td><td>Text</td></tr></tbody></table>'},
                {in: 'boo',      sel: [0],    want: '\n| Heading | Heading |'+tblBody+'boo', wantSel: [3, 10], wantHtml: '<table><thead><tr><th>Heading</th><th>Heading</th></tr></thead><tbody><tr><td>Text</td><td>Text</td></tr><tr><td>boo</td><td></td></tr></tbody></table>'},
                {in: 'boo',      sel: [0, 3], want: '\n| boo | Heading |'+tblBody,           wantSel: [9, 16], wantHtml: '<table><thead><tr><th>boo</th><th>Heading</th></tr></thead><tbody><tr><td>Text</td><td>Text</td></tr></tbody></table>'},
            ],
            'Bullet list' : [
                {in: '',         sel: [0],    want: '* ',                                    wantSel: [2, 2],  wantHtml: '<ul><li></li></ul>'},
                {in: 'zip',      sel: [0],    want: '* zip',                                 wantSel: [2, 2],  wantHtml: '<ul><li>zip</li></ul>'},
                {in: 'zip',      sel: [2, 2], want: '* zip',                                 wantSel: [4, 4],  wantHtml: '<ul><li>zip</li></ul>'},
                {in: 'zip',      sel: [3, 3], want: '* zip',                                 wantSel: [5, 5],  wantHtml: '<ul><li>zip</li></ul>'},
                {in: 'zip',      sel: [1, 2], want: '* zip',                                 wantSel: [3, 3],  wantHtml: '<ul><li>zip</li></ul>'},
                {in: 'zip',      sel: [0, 3], want: '* zip',                                 wantSel: [2, 2],  wantHtml: '<ul><li>zip</li></ul>'},
                {in: 'zip\nrar', sel: [0, 3], want: '* zip\nrar',                            wantSel: [2, 2],  wantHtml: '<ul><li>zip<br>rar</li></ul>'},
                {in: 'zip\nrar', sel: [0, 7], want: '* zip\n* rar',                          wantSel: [2, 2],  wantHtml: '<ul><li>zip</li><li>rar</li></ul>'},
                {in: 'zip\nrar', sel: [1, 5], want: '* zip\n* rar',                          wantSel: [3, 3],  wantHtml: '<ul><li>zip</li><li>rar</li></ul>'},
            ],
            'Numbered list' : [
                {in: '',         sel: [0],    want: '1. ',                                   wantSel: [3, 3],  wantHtml: '<ol><li></li></ol>'},
                {in: 'zip',      sel: [0],    want: '1. zip',                                wantSel: [3, 3],  wantHtml: '<ol><li>zip</li></ol>'},
                {in: 'zip',      sel: [2, 2], want: '1. zip',                                wantSel: [5, 5],  wantHtml: '<ol><li>zip</li></ol>'},
                {in: 'zip',      sel: [3, 3], want: '1. zip',                                wantSel: [6, 6],  wantHtml: '<ol><li>zip</li></ol>'},
                {in: 'zip',      sel: [1, 2], want: '1. zip',                                wantSel: [4, 4],  wantHtml: '<ol><li>zip</li></ol>'},
                {in: 'zip',      sel: [0, 3], want: '1. zip',                                wantSel: [3, 3],  wantHtml: '<ol><li>zip</li></ol>'},
                {in: 'zip\nrar', sel: [0, 3], want: '1. zip\nrar',                           wantSel: [3, 3],  wantHtml: '<ol><li>zip<br>rar</li></ol>'},
                {in: 'zip\nrar', sel: [0, 7], want: '1. zip\n1. rar',                        wantSel: [3, 3],  wantHtml: '<ol><li>zip</li><li>rar</li></ol>'},
                {in: 'zip\nrar', sel: [1, 5], want: '1. zip\n1. rar',                        wantSel: [4, 4],  wantHtml: '<ol><li>zip</li><li>rar</li></ol>'},
            ],
        };

        const visitAndEdit = () => {
            // Visit the page as anonymous
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Open the editor
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorForm().should('be.visible');
        };

        before(cy.backendReset);

        it('shows buttons based on domain config', () => {
            const btns = [
                'Bold (Ctrl+B)', 'Italic (Ctrl+I)', 'Strikethrough (Ctrl+Shift+X)', 'Link (Ctrl+K)',
                'Quote (Ctrl+Shift+.)', 'Code (Ctrl+E)', 'Hidden text', 'Image', 'Table', 'Bullet list (Ctrl+Shift+8)',
                'Numbered list (Ctrl+Shift+7)', 'Editor help'];

            /** Disable the given config value, visit the site and check the toolbar buttons. */
            const checkSetting = (key: string, hidesButton: string) => {
                // Disable the domain setting and check
                cy.backendUpdateDomainConfig(domainId, {[key]: false});
                visitAndEdit();
                EmbedPage.editorToolbar().find('.comentario-btn').attrValues('title')
                    .should('arrayMatch', btns.filter(b => !b.startsWith(hidesButton)));

                // Revert the domain setting
                cy.backendUpdateDomainConfig(domainId, {[key]: true});
            };

            // Check titles of all buttons
            visitAndEdit();
            EmbedPage.editorToolbar().find('.comentario-btn').attrValues('title').should('arrayMatch', btns);

            // Disable links and the Link button is gone
            checkSetting(DomainConfigKey.markdownLinksEnabled, 'Link');

            // Disable images and the Image button is gone
            checkSetting(DomainConfigKey.markdownImagesEnabled, 'Image');

            // Disable spoilers and the Hidden text button is gone
            checkSetting(DomainConfigKey.markdownSpoilersEnabled, 'Hidden text');

            // Disable tables and the Table button is gone
            checkSetting(DomainConfigKey.markdownTablesEnabled, 'Table');
        });

        it('exposes toolbar semantics and supports horizontal keyboard navigation', () => {
            visitAndEdit();

            EmbedPage.editorToolbar()
                .should('have.attr', 'role', 'toolbar')
                .and('have.attr', 'aria-label', 'Comment formatting')
                .and('have.attr', 'aria-orientation', 'horizontal')
                .find('.comentario-btn').as('toolbarControls')
                .first().should('have.attr', 'tabindex', '0');
            cy.get('@toolbarControls').not(':first').should('have.attr', 'tabindex', '-1');

            // Right arrow moves to the next control
            cy.get('@toolbarControls').first().focus().trigger('keydown', {key: 'ArrowRight'});
            cy.get('@toolbarControls').eq(1).should('be.focused').and('have.attr', 'tabindex', '0');
            cy.get('@toolbarControls').first().should('have.attr', 'tabindex', '-1');

            // Home and End move to the first and last controls
            cy.get('@toolbarControls').eq(1).trigger('keydown', {key: 'End'});
            cy.get('@toolbarControls').last().should('be.focused').and('have.attr', 'tabindex', '0');
            cy.get('@toolbarControls').last().trigger('keydown', {key: 'Home'});
            cy.get('@toolbarControls').first().should('be.focused').and('have.attr', 'tabindex', '0');

            // Left arrow wraps from the first control to Editor help
            cy.get('@toolbarControls').first().trigger('keydown', {key: 'ArrowLeft'});
            cy.get('@toolbarControls').last()
                .should('be.focused')
                .and('have.attr', 'title', 'Editor help')
                .and('have.attr', 'tabindex', '0');

            // Right arrow wraps back to the first control
            cy.get('@toolbarControls').last().trigger('keydown', {key: 'ArrowRight'});
            cy.get('@toolbarControls').first().should('be.focused').and('have.attr', 'tabindex', '0');
        });

        Object.entries(buttonTests).forEach(([button, btnTests]) =>
            context(`button '${button}'`, () =>
                btnTests.forEach(test =>
                    it(`handles text '${test.in}' and selection ${JSON.stringify(test.sel)}`, () => {
                        // Visit the page and open the editor
                        visitAndEdit();

                        // Put the text into the editor
                        EmbedPage.editorTextarea().should('be.focused')
                            .setValue(test.in)
                            // Select the required part
                            .then((ta: JQuery<HTMLInputElement>) => ta[0].setSelectionRange(test.sel[0], test.sel[1]));

                        // Click the button
                        EmbedPage.editorToolbar().find(`.comentario-btn[title^='${button}']`).click();

                        // Verify the editor
                        EmbedPage.editorTextarea()
                            .should('have.value', test.want)
                            .should(ta => {
                                expect(ta[0].selectionStart).eq(test.wantSel[0]);
                                expect(ta[0].selectionEnd)  .eq(test.wantSel[1]);
                            });

                        // Click on "Preview" and verify its content
                        EmbedPage.editorBtnPreview().click();
                        EmbedPage.editorPreview().invoke('html')
                            // Clean up all linebreaks as they are irrelevant in the produced HTML
                            .invoke('replaceAll', '\n', '')
                            .should(html => test.wantHtml instanceof RegExp ?
                                expect(html).to.match(test.wantHtml) :
                                expect(html).to.eq(test.wantHtml));
                    }))));

        it('has Editor help button', () => {
            visitAndEdit();
            EmbedPage.editorToolbar().find('.comentario-btn[title="Editor help"]')
                .should(
                    'be.anchor',
                    'https://edge.docs.comentario.app/en/kb/comment-editor/',
                    {newTab: true, noOpener: true, noReferrer: false, noFollow: false});
        });
    });
});
