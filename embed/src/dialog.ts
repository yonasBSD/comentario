import { createPopper } from '@popperjs/core/lib/popper-lite';
import { arrow, flip, offset, preventOverflow } from '@popperjs/core';
import { Placement } from '@popperjs/core/lib/enums';
import { Wrap } from './element-wrap';
import { UIToolkit } from './ui-toolkit';
import { TranslateFunc } from './models';

export interface DialogPositioning {
    /** Reference element. */
    ref: Wrap<any>;
    /** Dialog placement. */
    placement?: Placement;
}

/**
 * Generic popup dialog component.
 */
export class Dialog {

    /** Sequence number used to generate unique title element IDs for aria-labelledby. */
    private static idSeq = 0;

    private backdrop?: Wrap<HTMLDivElement>;
    private dialogBox?: Wrap<HTMLDivElement>;
    private btnClose?: Wrap<HTMLButtonElement>;
    private resolve?: () => void;
    private animationDone?: () => void;

    /** Element that held the focus before the dialog was opened, to restore it on close. */
    private previouslyFocused?: HTMLElement;

    private _confirmed = false;

    protected constructor(
        /** Function for obtaining translated messages. */
        protected readonly t: TranslateFunc,
        /** Parent element that will host the dialog and the backdrop. */
        private readonly parent: Wrap<any>,
        /** Dialog title. */
        private readonly title: string,
        /** Optional positioning settings for the dialog. */
        private readonly pos?: DialogPositioning,
    ) {}

    /**
     * Whether the dialog has been confirmed when closed.
     */
    get confirmed(): boolean {
        return this._confirmed;
    }

    /**
     * Main method that show the dialog and resolves with the provided data when the dialog is closed.
     * @param data Data to resolve the promise with.
     */
    run<T>(data: T): Promise<T> {
        return new Promise(resolve => {
            this.resolve = () => resolve(data);

            // Remember the currently focused element to restore the focus when the dialog is closed
            const active = document.activeElement;
            this.previouslyFocused = active instanceof HTMLElement ? active : undefined;

            // Generate a unique ID for the title element, to be referenced from the dialog's aria-labelledby
            const titleId = `dialog-title-${++Dialog.idSeq}`;

            // Create a login box
            this.dialogBox = UIToolkit.div('dialog', 'fade-in')
                // Mark up as a modal dialog labelled by its title
                .attr({role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': Wrap.idPrefix + titleId})
                // Don't propagate the click to prevent cancelling the dialog, which happens when the click reaches the
                // parent container
                .click((_, e) => e.stopPropagation())
                // Close the dialog on Escape key, and keep the focus trapped inside the dialog on Tab
                .keydown((_, e) => this.handleKeydown(e))
                // Invoke the animation callback when animation has ended or was interrupted
                .animated(() => this.animationDone?.())
                .append(
                    // Dialog header
                    this.renderHeader(titleId),
                    // Dialog body + contents
                    UIToolkit.div('dialog-body').append(this.renderContent()));

            // Create a backdrop
            this.backdrop = UIToolkit.div('backdrop', 'fade-in')
                // Cancel the dialog when clicked outside
                .click(() => this.dismiss())
                .appendTo(this.parent);

            // Set up the animation end callback
            this.animationDone = () => {
                this.animationDone = undefined;

                // Scroll to the dialog element, if necessary
                this.dialogBox!.scrollTo();

                // Move the focus into the dialog (to the close button), unless a subclass has already focused something
                if (!this.dialogBox!.element.contains(document.activeElement)) {
                    this.btnClose?.focus();
                }

                // Call the callback
                this.onShow();
            };

            // Insert the dialog into the DOM
            this.dialogBox.appendTo(this.parent);

            // Position the element using Popper, if required
            this.popperBind();
        });
    }

    /**
     * Must render and return the content of the dialog.
     * @protected
     */
    protected renderContent(): Wrap<any> | null | undefined {
        return null;
    }

    /**
     * Dismiss the dialog, setting the confirmed property.
     * @param confirmed Value of confirmed to set.
     * @protected
     */
    protected dismiss(confirmed?: boolean) {
        // Set up the animation end callback
        this.animationDone = () => {
            this.animationDone = undefined;

            // Clean up the elements
            this.dialogBox!.remove();
            this.backdrop!.remove();

            // Restore the focus to the element that had it before the dialog was opened
            this.previouslyFocused?.focus();
            this.previouslyFocused = undefined;

            // Resolve the promise, returning the dialog
            this._confirmed = !!confirmed;
            this.resolve?.();
        };

        // Animate-close the dialog
        this.dialogBox!.noClasses('fade-in').classes('fade-out');
        this.backdrop!.noClasses('fade-in').classes('fade-out');
    }

    /**
     * Called whenever the dialog has been shown.
     * @protected
     */
    protected onShow(): void {
        // Does nothing by default
    }

    private renderHeader(titleId: string): Wrap<HTMLDivElement> {
        return UIToolkit.div('dialog-header')
            .append(
                // Title, marked up as a heading and referenced by the dialog's aria-labelledby
                Wrap.new('h1').classes('dialog-title').id(titleId).inner(this.title),
                // Close button
                this.btnClose = UIToolkit.toolButton('times', this.t('actionClose'), () => this.dismiss(), 'dialog-btn-close'));
    }

    /**
     * Handle a keydown event on the dialog: close it on Escape and trap the focus within it on Tab.
     * @param e Keyboard event.
     */
    private handleKeydown(e: KeyboardEvent) {
        switch (e.code) {
            // Close the dialog on a plain Escape
            case 'Escape':
                if (!e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) {
                    this.dismiss();
                    return;
                }
                break;

            // Trap the focus inside the dialog on Tab/Shift+Tab
            case 'Tab': {
                const [first, last] = this.focusableFirstLast();
                if (first && last) {
                    // Shift+Tab on the first element wraps to the last, Tab on the last wraps to the first
                    const active = document.activeElement;
                    if (e.shiftKey && (active === first || !this.dialogBox!.element.contains(active))) {
                        e.preventDefault();
                        last.focus();
                    } else if (!e.shiftKey && active === last) {
                        e.preventDefault();
                        first.focus();
                    }
                }
                break;
            }
        }
    }

    /**
     * Return the first and the last focusable elements within the dialog box, when searched for in document order, or
     * 2 `undefined`s when none found.
     */
    private focusableFirstLast(): [HTMLElement, HTMLElement] | [undefined, undefined] {
        const els = Array.from(
            this.dialogBox!.element.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, [tabindex]'))
            // Skip disabled, explicitly non-tabbable, or hidden elements
            .filter(el =>
                !el.hasAttribute('disabled') &&
                el.getAttribute('tabindex') !== '-1' &&
                el.offsetParent !== null);
        return els.length ? [els[0], els[els.length - 1]] : [undefined, undefined];
    }

    private popperBind() {
        // Position the element using Popper, if required
        if (!this.pos?.ref?.ok) {
            return;
        }

        // Add an arrow element to the dialog
        const wa = UIToolkit.div('dialog-arrow');
        this.dialogBox!.append(wa);

        // Set up the arrow modifier
        const modArrow = arrow;
        modArrow.options = {element: wa.element, padding: 8};

        // Set up the offset modifier
        const modOffset = offset;
        modOffset.options = {offset: [8, 8]};

        createPopper(
            this.pos.ref.element,
            this.dialogBox!.element,
            {
                placement: this.pos.placement,
                modifiers: [preventOverflow, flip, modArrow, modOffset],
            });
    }
}
