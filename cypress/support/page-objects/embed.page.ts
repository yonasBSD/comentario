/** Known comment sort button labels. */
export type SortButtonLabel = 'Votes' | 'Oldest' | 'Newest';

/**
 * Page object for the embedded Comentario comments.
 */
export class EmbedPage {

    /** Root element (single <comentario-comments> element only). */
    static readonly root = () => cy.get('.comentario-root');

    /** Message box. */
    static readonly messageBox = () => this.root().find('.comentario-message-box');

    /** Profile bar. */
    static readonly profileBar            = () => this.root().find('.comentario-profile-bar');
    static readonly profileBarName        = () => this.profileBar().find('.comentario-name');
    static readonly profileBarBtnSignIn   = () => this.profileBar().contains('button', 'Sign in');
    static readonly profileBarBtnLock     = () => this.profileBar().find('button[title="Lock"]');
    static readonly profileBarBtnUnlock   = () => this.profileBar().find('button[title="Unlock"]');
    static readonly profileBarBtnSettings = () => this.profileBar().find('button[title="Settings"]');
    static readonly profileBarBtnLogout   = () => this.profileBar().find('button[title="Logout"]');

    /** Main area */
    static readonly mainArea              = () => this.root().find('.comentario-main-area');
    static readonly moderationNotice      = () => this.mainArea().find('.comentario-page-moderation-notice');
    static readonly addCommentHost        = () => this.mainArea().find('.comentario-add-comment-host');
    static readonly addCommentPlaceholder = () => this.addCommentHost().find('.comentario-add-comment-placeholder');
    static readonly threadToolbar         = () => this.mainArea().find('.comentario-thread-toolbar');
    static readonly threadToolbarBtnRss   = () => this.threadToolbar().contains('button', 'RSS');
    static readonly sortButtons           = () => this.threadToolbar().find('.comentario-sort-buttons');
    static readonly sortBtnVotes          = () => this.sortButtons().contains('button', 'Votes');
    static readonly sortBtnOldest         = () => this.sortButtons().contains('button', 'Oldest');
    static readonly sortBtnNewest         = () => this.sortButtons().contains('button', 'Newest');
    static readonly comments              = () => this.mainArea().find('.comentario-comments');

    /** Card's collapse/expand toggler for the comment with the given ID. */
    static readonly cardToggler = (id: string) => this.root().find(`#comentario-${id}`).closest('.comentario-card').find('> .comentario-card-expand-toggler');

    /** Comment editor. */
    static readonly editorForm       = () => this.mainArea().find('form.comentario-comment-editor');
    static readonly editorToolbar    = () => this.editorForm().find('.comentario-toolbar');
    static readonly editorTextarea   = () => this.editorForm().find('textarea');
    static readonly editorPreview    = () => this.editorForm().find('.comentario-comment-editor-preview');
    static readonly editorBtnCancel  = () => this.editorForm().contains('.comentario-comment-editor-footer button', 'Cancel');
    static readonly editorBtnPreview = () => this.editorForm().contains('.comentario-comment-editor-footer button', 'Preview');
    static readonly editorBtnSubmit  = () => this.editorForm().find('.comentario-comment-editor-footer button[type=submit]');

    /** Main area */
    static readonly footer = () => this.root().find('.comentario-footer');

    /** A dialog window. */
    static readonly dialog = () => this.root().find('.comentario-dialog');

    /**
     * Find and return a titled comment toolbar button for a comment with the given ID.
     * @param id Comment ID.
     * @param title Button title.
     */
    static commentToolbarButton(id: string, title: string) {
        return this.root().find(`#comentario-${id} .comentario-toolbar button[title="${title}"]`);
    }

    /**
     * Find and return the card element of the comment with the given ID.
     * @param id Comment ID.
     */
    static commentCard(id: string) {
        return this.root().find(`#comentario-${id}`);
    }

    /**
     * Find and return the moderation notice of the comment with the given ID.
     * @param id Comment ID.
     */
    static commentModerationNotice(id: string) {
        return this.commentCard(id).find('.comentario-moderation-notice');
    }

    /**
     * Find and return all spoiler blocks in the text of the comment with the given ID, outermost first.
     * @param id Comment ID.
     */
    static commentSpoilers(id: string) {
        return this.commentCard(id).find('> .comentario-card-body .comentario-spoiler');
    }

    /** Find and return all spoiler blocks in the comment editor preview, outermost first. */
    static editorPreviewSpoilers() {
        return this.editorPreview().find('.comentario-spoiler');
    }

    /**
     * Add a root comment or reply on the current page.
     * @param parentId Parent comment ID. If undefined, a root comment is created.
     * @param markdown Markdown text of the comment.
     * @param clickUnregistered Whether the user will be given an option to submit the comment without registration in the Login dialog.
     * @param authorName Optional name of the (unregistered) author in case clickUnregistered is true.
     */
    static addComment(parentId: string | undefined, markdown: string, clickUnregistered: boolean, authorName?: string) {
        // Click the reply button or the add-comment placeholder
        if (parentId) {
            this.commentToolbarButton(parentId, 'Reply').click();
        } else {
            this.addCommentPlaceholder().click();
        }

        // Verify the editor is shown
        this.editorForm().should('be.visible');

        // Enter comment text
        this.editorTextarea().should('be.focused').setValue(markdown);

        // Submit the comment
        this.editorBtnSubmit().should('have.text', 'Add Comment').click();

        // If we're to comment unregistered, the Login dialog must appear
        if (clickUnregistered) {
            this.dialog().find('#comentario-unregistered-form').as('addCommentUnregForm').should('be.visible');
            cy.get('@addCommentUnregForm').find('input[name=userName]').setValue(authorName ?? '');
            cy.get('@addCommentUnregForm').find('button[type=submit]').click();
        }
    }

    /**
     * Vote for a comment with the given ID.
     * @param id Comment ID.
     * @param negative Downvote the comment if true, otherwise upvote.
     */
    static commentVote(id: string, negative: boolean) {
        return this.commentToolbarButton(id, negative ? 'Downvote' : 'Upvote').click();
    }

    /** Assert there's no dialog. */
    static noDialog() {
        this.dialog().should('not.exist');
    }

    /**
     * Verify the given sort button is the active one, and no other is.
     * @param label Label of the button that must be active.
     * @param ascending Whether the button is expected to be marked as "ascending" (only applies to the Votes button).
     */
    static checkActiveSortBtn(label: SortButtonLabel, ascending?: boolean) {
        // Exactly one button is marked as current, and it's the expected one
        this.sortButtons().find('button[aria-current="true"]').should('have.length', 1)
            .and('have.text', label)
            .and('have.class', 'comentario-btn-active')
            // The "ascending" marker only ever applies to the Votes button
            .and(ascending ? 'have.class' : 'not.have.class', 'comentario-sort-asc');
    }
}

/**
 * Page object for an abstract dialog in the embedded Comentario.
 */
export abstract class EmbedDialogPage {

    /** Root element. */
    static readonly root = () => EmbedPage.dialog();

    /** Header. */
    static readonly header = () => this.root().find('.comentario-dialog-header');

    /** Title heading. */
    static readonly title = () => this.header().find('.comentario-dialog-title');

    /** Close ("X") button. */
    static readonly btnClose = () => this.header().find('.comentario-dialog-btn-close');

    /** Body. */
    static readonly body = () => this.root().find('.comentario-dialog-body');
}

/**
 * Page object for the confirmation dialog.
 */
export class EmbedConfirmDialogPage extends EmbedDialogPage {

    /** Strings. */
    static readonly HEADING = 'Confirm';

    /** Buttons. */
    static readonly btnCancel = () => this.body().contains('button', 'Cancel');
    static readonly btnOk     = () => this.body().contains('button', 'OK');

    /** Assert the dialog is visible and displays the given text. */
    static isVisible(text: string) {
        this.root().should('be.visible');
        this.header().should('have.text', this.HEADING).and('be.visible');
        this.body().should('contain.text', text);
    }
}

/**
 * Page object for the User settings dialog.
 */
export class EmbedSettingsDialogPage extends EmbedDialogPage {

    /** Strings. */
    static readonly HEADING = 'User settings';
    static readonly LABEL_EDIT_PROFILE = 'Edit Comentario profile';

    /** Controls. */
    static readonly cbNotifyNewCommentsOnPage = () => this.body().find('#comentario-cb-notify-new-comments-on-page');
    static readonly cbNotifyModerator         = () => this.body().find('#comentario-cb-notify-moderator');
    static readonly cbNotifyReplies           = () => this.body().find('#comentario-cb-notify-replies');
    static readonly cbNotifyCommentStatus     = () => this.body().find('#comentario-cb-notify-comment-status');
    static readonly inpCustomName             = () => this.body().find('input[name=customName]');
    static readonly btnSave                   = () => this.body().find('button[type=submit]');

    /** Edit profile button. */
    static readonly btnEditProfile = () => this.body().contains('button', this.LABEL_EDIT_PROFILE);

    /** Assert the dialog is visible. */
    static isVisible() {
        this.root().should('be.visible');
        this.header().should('have.text', this.HEADING).and('be.visible');
    }
}
