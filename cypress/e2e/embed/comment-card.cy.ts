import { DomainConfigKey, DOMAINS, TEST_PATHS, USERS } from '../../support/cy-utils';
import { EmbedConfirmDialogPage, EmbedPage } from '../../support/page-objects/embed.page';

context('Comment card', () => {

    const commentsAnon =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        - buttons: [Upvote, Downvote, Reply]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        `;
    const commentsComm =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
              - buttons: [Upvote, Downvote, Reply, Edit, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply]
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        - buttons: [Upvote, Downvote, Reply]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        `;
    const commentsCommNoDel =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply]
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        - buttons: [Upvote, Downvote, Reply]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        `;
    const commentsCommNoEdit =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply]
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        - buttons: [Upvote, Downvote, Reply]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        `;
    const commentsAceNoModDel =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit]
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
          - buttons: [Upvote, Downvote, Reply, Edit]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
        `;
    const commentsAceNoModEdit =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Delete]
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
          - buttons: [Upvote, Downvote, Reply, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
        `;
    const commentsAceNoModDelEdit =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply]
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
        `;
    const commentsKingNoModDel =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit]
            - buttons: [Upvote, Downvote, Reply, Edit]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit]
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit]
          - buttons: [Upvote, Downvote, Reply, Edit]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit]
        `;
    const commentsKingNoModEdit =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Delete]
            - buttons: [Upvote, Downvote, Reply, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Delete]
        - buttons: [Upvote, Downvote, Reply, Sticky, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Delete]
          - buttons: [Upvote, Downvote, Reply, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Delete]
        `;
    const commentsKingNoModDelEdit =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        - buttons: [Upvote, Downvote, Reply, Sticky]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply]
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        `;
    const commentsRoot =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              - buttons: [Upvote, Downvote, Reply, Edit, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
          - buttons: [Upvote, Downvote, Reply, Edit, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit, Delete]
        `;
    const commentsRootNoDel =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit]
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit]
            - buttons: [Upvote, Downvote, Reply, Edit]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit]
        - buttons: [Upvote, Downvote, Reply, Sticky, Edit]
          children:
          - buttons: [Upvote, Downvote, Reply, Edit]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit]
          - buttons: [Upvote, Downvote, Reply, Edit]
            children:
            - buttons: [Upvote, Downvote, Reply, Edit]
              children:
              - buttons: [Upvote, Downvote, Reply, Edit]
                children:
                - buttons: [Upvote, Downvote, Reply, Edit]
        `;
    const commentsRootNoEdit =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Delete]
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Delete]
            - buttons: [Upvote, Downvote, Reply, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Delete]
        - buttons: [Upvote, Downvote, Reply, Sticky, Delete]
          children:
          - buttons: [Upvote, Downvote, Reply, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Delete]
          - buttons: [Upvote, Downvote, Reply, Delete]
            children:
            - buttons: [Upvote, Downvote, Reply, Delete]
              children:
              - buttons: [Upvote, Downvote, Reply, Delete]
                children:
                - buttons: [Upvote, Downvote, Reply, Delete]
        `;
    const commentsRootNoDelEdit =
        // language=yaml
        `
        - buttons: [Upvote, Downvote, Reply, Sticky]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        - buttons: [Upvote, Downvote, Reply, Sticky]
          children:
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
          - buttons: [Upvote, Downvote, Reply]
            children:
            - buttons: [Upvote, Downvote, Reply]
              children:
              - buttons: [Upvote, Downvote, Reply]
                children:
                - buttons: [Upvote, Downvote, Reply]
        `;
        const commentsNoVoting =
            // language=yaml
            `
            - score: null
              children:
              - score: null
                children:
                - score: null
                  children:
                  - score: null
                  - score: null
                    children:
                    - score: null
                - score: null
                  children:
                  - score: null
                    children:
                    - score: null
            - score: null
              children:
              - score: null
                children:
                - score: null
              - score: null
                children:
                - score: null
                  children:
                  - score: null
                    children:
                    - score: null
            `;

    //------------------------------------------------------------------------------------------------------------------

    context('toolbar', () => {

        const isOff = (b: boolean, s: string) => b ? '' : `, ${s} off`;

        const users = [
            {name: 'superuser',   user: USERS.root},
            {name: 'owner',       user: USERS.ace},
            {name: 'moderator',   user: USERS.king},
            {name: 'commenter',   user: USERS.commenterTwo},
            {name: 'read-only',   user: USERS.commenterThree},
            {name: 'non-domain',  user: USERS.commenterOne},
            {name: 'anonymous',   user: USERS.anonymous},
        ];
        const tests = [
            // Superuser
            {user: USERS.root,           comments: commentsRoot,             delOwn: true,  delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.root,           comments: commentsRoot,             delOwn: false, delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.root,           comments: commentsRootNoDel,        delOwn: true,  delMod: false, editOwn: true,  editMod: true},
            {user: USERS.root,           comments: commentsRootNoDel,        delOwn: false, delMod: false, editOwn: true,  editMod: true},
            {user: USERS.root,           comments: commentsRoot,             delOwn: true,  delMod: true,  editOwn: false, editMod: true},
            {user: USERS.root,           comments: commentsRootNoEdit,       delOwn: true,  delMod: true,  editOwn: true,  editMod: false},
            {user: USERS.root,           comments: commentsRootNoEdit,       delOwn: true,  delMod: true,  editOwn: false, editMod: false},
            {user: USERS.root,           comments: commentsRoot,             delOwn: false, delMod: true,  editOwn: false, editMod: true},
            {user: USERS.root,           comments: commentsRootNoDelEdit,    delOwn: true,  delMod: false, editOwn: true,  editMod: false},
            {user: USERS.root,           comments: commentsRootNoDelEdit,    delOwn: false, delMod: false, editOwn: false, editMod: false},
            // Owner
            {user: USERS.ace,            comments: commentsRoot,             delOwn: true,  delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.ace,            comments: commentsRoot,             delOwn: false, delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.ace,            comments: commentsAceNoModDel,      delOwn: true,  delMod: false, editOwn: true,  editMod: true},
            {user: USERS.ace,            comments: commentsRootNoDel,        delOwn: false, delMod: false, editOwn: true,  editMod: true},
            {user: USERS.ace,            comments: commentsRoot,             delOwn: true,  delMod: true,  editOwn: false, editMod: true},
            {user: USERS.ace,            comments: commentsAceNoModEdit,     delOwn: true,  delMod: true,  editOwn: true,  editMod: false},
            {user: USERS.ace,            comments: commentsRootNoEdit,       delOwn: true,  delMod: true,  editOwn: false, editMod: false},
            {user: USERS.ace,            comments: commentsRoot,             delOwn: false, delMod: true,  editOwn: false, editMod: true},
            {user: USERS.ace,            comments: commentsAceNoModDelEdit,  delOwn: true,  delMod: false, editOwn: true,  editMod: false},
            {user: USERS.ace,            comments: commentsRootNoDelEdit,    delOwn: false, delMod: false, editOwn: false, editMod: false},
            // Moderator
            {user: USERS.king,           comments: commentsRoot,             delOwn: true,  delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.king,           comments: commentsRoot,             delOwn: false, delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.king,           comments: commentsKingNoModDel,     delOwn: true,  delMod: false, editOwn: true,  editMod: true},
            {user: USERS.king,           comments: commentsRootNoDel,        delOwn: false, delMod: false, editOwn: true,  editMod: true},
            {user: USERS.king,           comments: commentsRoot,             delOwn: true,  delMod: true,  editOwn: false, editMod: true},
            {user: USERS.king,           comments: commentsKingNoModEdit,    delOwn: true,  delMod: true,  editOwn: true,  editMod: false},
            {user: USERS.king,           comments: commentsRootNoEdit,       delOwn: true,  delMod: true,  editOwn: false, editMod: false},
            {user: USERS.king,           comments: commentsRoot,             delOwn: false, delMod: true,  editOwn: false, editMod: true},
            {user: USERS.king,           comments: commentsKingNoModDelEdit, delOwn: true,  delMod: false, editOwn: true,  editMod: false},
            {user: USERS.king,           comments: commentsRootNoDelEdit,    delOwn: false, delMod: false, editOwn: false, editMod: false},
            // Commenter
            {user: USERS.commenterTwo,   comments: commentsComm,             delOwn: true,  delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.commenterTwo,   comments: commentsCommNoDel,        delOwn: false, delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.commenterTwo,   comments: commentsComm,             delOwn: true,  delMod: false, editOwn: true,  editMod: true},
            {user: USERS.commenterTwo,   comments: commentsCommNoDel,        delOwn: false, delMod: false, editOwn: true,  editMod: true},
            {user: USERS.commenterTwo,   comments: commentsCommNoEdit,       delOwn: true,  delMod: true,  editOwn: false, editMod: true},
            {user: USERS.commenterTwo,   comments: commentsComm,             delOwn: true,  delMod: true,  editOwn: true,  editMod: false},
            {user: USERS.commenterTwo,   comments: commentsCommNoEdit,       delOwn: true,  delMod: true,  editOwn: false, editMod: false},
            {user: USERS.commenterTwo,   comments: commentsAnon,             delOwn: false, delMod: true,  editOwn: false, editMod: true},
            {user: USERS.commenterTwo,   comments: commentsComm,             delOwn: true,  delMod: false, editOwn: true,  editMod: false},
            {user: USERS.commenterTwo,   comments: commentsAnon,             delOwn: false, delMod: false, editOwn: false, editMod: false},
            // Read-only
            {user: USERS.commenterThree, comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.commenterThree, comments: commentsAnon,             delOwn: false, delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.commenterThree, comments: commentsAnon,             delOwn: true,  delMod: false, editOwn: true,  editMod: true},
            {user: USERS.commenterThree, comments: commentsAnon,             delOwn: false, delMod: false, editOwn: true,  editMod: true},
            {user: USERS.commenterThree, comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: false, editMod: true},
            {user: USERS.commenterThree, comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: true,  editMod: false},
            {user: USERS.commenterThree, comments: commentsAnon,             delOwn: false, delMod: false, editOwn: false, editMod: false},
            // Non-domain
            {user: USERS.commenterOne,   comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.commenterOne,   comments: commentsAnon,             delOwn: false, delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.commenterOne,   comments: commentsAnon,             delOwn: true,  delMod: false, editOwn: true,  editMod: true},
            {user: USERS.commenterOne,   comments: commentsAnon,             delOwn: false, delMod: false, editOwn: true,  editMod: true},
            {user: USERS.commenterOne,   comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: false, editMod: true},
            {user: USERS.commenterOne,   comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: true,  editMod: false},
            {user: USERS.commenterOne,   comments: commentsAnon,             delOwn: false, delMod: false, editOwn: false, editMod: false},
            // Anonymous
            {user: USERS.anonymous,      comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.anonymous,      comments: commentsAnon,             delOwn: false, delMod: true,  editOwn: true,  editMod: true},
            {user: USERS.anonymous,      comments: commentsAnon,             delOwn: true,  delMod: false, editOwn: true,  editMod: true},
            {user: USERS.anonymous,      comments: commentsAnon,             delOwn: false, delMod: false, editOwn: true,  editMod: true},
            {user: USERS.anonymous,      comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: false, editMod: true},
            {user: USERS.anonymous,      comments: commentsAnon,             delOwn: true,  delMod: true,  editOwn: true,  editMod: false},
            {user: USERS.anonymous,      comments: commentsAnon,             delOwn: false, delMod: false, editOwn: false, editMod: false},
        ];

        // Iterate users
        users.forEach(userTest =>
            context(`for ${userTest.name} user`, () => {

                before(cy.backendReset);

                const goHome = () =>
                    userTest.user.isAnonymous ?
                        // Go directly to the page if the user is anonymous
                        cy.testSiteVisit(TEST_PATHS.home) :
                        // Login via API otherwise
                        cy.testSiteLoginViaApi(userTest.user, TEST_PATHS.home);

                // Only grab tests for the current user
                tests.filter(t => t.user.id === userTest.user.id)
                    .forEach(test =>
                        it(
                            'shows correct buttons' +
                                isOff(test.delOwn,  'own deletion') +
                                isOff(test.delMod,  'moderator deletion') +
                                isOff(test.editOwn, 'own editing') +
                                isOff(test.editMod, 'moderator editing'),
                            () => {
                                // Update the domain config as needed
                                cy.backendUpdateDomainConfig(
                                    DOMAINS.localhost.id,
                                    {
                                        [DomainConfigKey.commentDeletionAuthor]:    test.delOwn,
                                        [DomainConfigKey.commentDeletionModerator]: test.delMod,
                                        [DomainConfigKey.commentEditingAuthor]:     test.editOwn,
                                        [DomainConfigKey.commentEditingModerator]:  test.editMod,
                                    });

                                // Open Home test page
                                goHome();

                                // Verify comments
                                cy.commentTree('buttons').should('yamlMatch', test.comments);
                            }));

                it('hides scores when voting is disabled', () => {
                    // Disable voting and check the homepage
                    cy.backendReset();
                    cy.backendUpdateDomainConfig(DOMAINS.localhost.id, {[DomainConfigKey.enableCommentVoting]: false});
                    goHome();
                    cy.commentTree('score').should('yamlMatch', commentsNoVoting);
                });
            }));

        context('comment voting', () => {

            beforeEach(cy.backendReset);

            it('exposes the current vote with aria-pressed', () => {
                const commentId = '0b5e258b-ecc6-4a9c-9f31-f775d88a258b';
                const upvote = () => EmbedPage.commentToolbarButton(commentId, 'Upvote');
                const downvote = () => EmbedPage.commentToolbarButton(commentId, 'Downvote');

                cy.testSiteLoginViaApi(USERS.commenterOne, TEST_PATHS.comments);
                upvote().should('have.attr', 'aria-pressed', 'false');
                downvote().should('have.attr', 'aria-pressed', 'false');

                // Select an upvote
                EmbedPage.commentVote(commentId, false);
                upvote().should('have.attr', 'aria-pressed', 'true');
                downvote().should('have.attr', 'aria-pressed', 'false');

                // Replace it with a downvote
                EmbedPage.commentVote(commentId, true);
                upvote().should('have.attr', 'aria-pressed', 'false');
                downvote().should('have.attr', 'aria-pressed', 'true');

                // Pressing the selected button again removes the vote
                EmbedPage.commentVote(commentId, true);
                upvote().should('have.attr', 'aria-pressed', 'false');
                downvote().should('have.attr', 'aria-pressed', 'false');
            });

            [
                {name: 'superuser',   user: USERS.root},
                {name: 'owner',       user: USERS.ace},
                {name: 'moderator',   user: USERS.king},
                {name: 'commenter',   user: USERS.commenterTwo},
                {name: 'read-only',   user: USERS.commenterThree},
                {name: 'non-domain',  user: USERS.commenterOne},
            ]
                .forEach(test =>
                    it(`allows ${test.name} user to vote`, () => {
                        cy.testSiteLoginViaApi(test.user, TEST_PATHS.comments);
                        cy.commentTree('score').should('yamlMatch', '- score: 0');

                        // Downvote the comment
                        EmbedPage.commentVote('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', true);
                        cy.commentTree('score').should('yamlMatch', '- score: -1');

                        // Downvote the comment again, the vote cancels itself out
                        EmbedPage.commentVote('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', true);
                        cy.commentTree('score').should('yamlMatch', '- score: 0');

                        // Upvote, then downvote the comment
                        EmbedPage.commentVote('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', false);
                        EmbedPage.commentVote('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', true);
                        cy.commentTree('score').should('yamlMatch', '- score: -1');

                        // Downvote the comment again, the vote cancels itself out
                        EmbedPage.commentVote('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', true);
                        cy.commentTree('score').should('yamlMatch', '- score: 0');
                    }));

            it('allows anonymous user to vote after login', () => {
                cy.testSiteVisit(TEST_PATHS.comments);
                cy.commentTree('score').should('yamlMatch', '- score: 0');

                // Downvote the comment and get a login dialog
                EmbedPage.commentVote('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', true);

                // Log in and expect a downvoted comment
                cy.testSiteLogin(USERS.commenterOne, {clickSignIn: false});
                cy.commentTree('score').should('yamlMatch', '- score: -1');

                // Upvote the comment
                EmbedPage.commentVote('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', false);
                cy.commentTree('score').should('yamlMatch', '- score: 1');

                // Upvote the comment again, the vote cancels itself out
                EmbedPage.commentVote('0b5e258b-ecc6-4a9c-9f31-f775d88a258b', false);
                cy.commentTree('score').should('yamlMatch', '- score: 0');
            });
        });
    });

    context('moderation', () => {

        /** ID of the seeded root (and sticky) comment on the Comments page. */
        const rootId = '0b5e258b-ecc6-4a9c-9f31-f775d88a258b';

        const domainId = DOMAINS.localhost.id;
        const pagePath = TEST_PATHS.comments;

        beforeEach(cy.backendReset);

        context('of pending comment', () => {

            const treePending =
                // language=yaml
                `
                - html: <p>This is a <b>root</b>, sticky comment</p>
                  pending: false
                  buttons: [Upvote, Downvote, Reply, Unsticky, Edit, Delete]
                  children:
                  - html: <p>Pending reply</p>
                    pending: true
                    buttons: [Upvote, Downvote, Reply, Approve, Reject, Edit, Delete]
                `;
            const treeModerated = (pending: boolean) =>
                // language=yaml
                `
                - html: <p>This is a <b>root</b>, sticky comment</p>
                  pending: false
                  buttons: [Upvote, Downvote, Reply, Unsticky, Edit, Delete]
                  children:
                  - html: <p>Pending reply</p>
                    pending: ${pending}
                    buttons: [Upvote, Downvote, Reply, Edit, Delete]
                `;

            beforeEach(() => {
                // Add an anonymous, and hence pending, reply to the root comment
                cy.commentAddViaApi(domainId, pagePath, rootId, 'Pending reply')
                    .its('body.comment').then((c: any) => {
                        expect(c.isPending).true;
                        cy.wrap(c.id).as('replyId');
                    });

                // Login as a moderator: the reply is pending, showing a notice and the Approve/Reject buttons
                cy.testSiteLoginViaApi(USERS.king, pagePath);
                cy.commentTree('html', 'pending', 'buttons').should('yamlMatch', treePending);
                cy.get<string>('@replyId').then(id =>
                    EmbedPage.commentModerationNotice(id)
                        .should('have.text', 'This comment is awaiting moderator approval.'));
            });

            it('allows to approve comment', () => {
                // Click Approve: the pending status, the notice, and the moderation buttons are all gone
                cy.get<string>('@replyId').then(id => {
                    EmbedPage.commentToolbarButton(id, 'Approve').click();
                    cy.commentTree('html', 'pending', 'buttons').should('yamlMatch', treeModerated(false));
                    EmbedPage.commentModerationNotice(id).should('not.exist');

                    // The change persists upon reload
                    cy.testSiteVisit(pagePath);
                    cy.commentTree('html', 'pending', 'buttons').should('yamlMatch', treeModerated(false));
                    EmbedPage.commentModerationNotice(id).should('not.exist');
                });
            });

            it('allows to reject comment', () => {
                // Click Reject: the comment gets rejected, keeping a moderation notice
                cy.get<string>('@replyId').then(id => {
                    EmbedPage.commentToolbarButton(id, 'Reject').click();
                    cy.commentTree('html', 'pending', 'buttons').should('yamlMatch', treeModerated(false));
                    EmbedPage.commentCard(id).should('have.class', 'comentario-rejected');
                    EmbedPage.commentModerationNotice(id)
                        .should('have.text', 'This comment was rejected by a moderator because it\'s spam or inappropriate.');

                    // Upon reload the rejected comment is gone altogether: it's not returned by the API anymore
                    cy.testSiteVisit(pagePath);
                    cy.commentTree('html', 'pending', 'buttons').should('yamlMatch',
                        // language=yaml
                        `
                        - html: <p>This is a <b>root</b>, sticky comment</p>
                          pending: false
                          buttons: [Upvote, Downvote, Reply, Unsticky, Edit, Delete]
                        `);
                    EmbedPage.commentCard(id).should('not.exist');
                });
            });
        });

        context('sticky toggle', () => {

            it('allows moderator to toggle comment stickiness', () => {
                // Login as a moderator: the root comment is initially sticky
                cy.testSiteLoginViaApi(USERS.king, pagePath);
                cy.commentTree('sticky').should('yamlMatch', '- sticky: true');

                // Unsticky the comment via the toolbar button
                EmbedPage.commentToolbarButton(rootId, 'Unsticky').click();
                cy.commentTree('sticky').should('yamlMatch', '- sticky: false');

                // The change persists upon reload
                cy.testSiteVisit(pagePath);
                cy.commentTree('sticky').should('yamlMatch', '- sticky: false');

                // Sticky the comment again, which also persists
                EmbedPage.commentToolbarButton(rootId, 'Sticky').click();
                cy.commentTree('sticky').should('yamlMatch', '- sticky: true');
                cy.testSiteVisit(pagePath);
                cy.commentTree('sticky').should('yamlMatch', '- sticky: true');
            });
        });

        context('deletion', () => {

            it('allows moderator to delete comment', () => {
                cy.testSiteLoginViaApi(USERS.king, pagePath);

                // Click Delete, but cancel the confirmation: nothing happens
                EmbedPage.commentToolbarButton(rootId, 'Delete').click();
                EmbedConfirmDialogPage.isVisible('Are you sure you want to delete this comment?');
                EmbedConfirmDialogPage.btnCancel().click();
                EmbedPage.noDialog();
                cy.commentTree('html').should('yamlMatch', '- html: <p>This is a <b>root</b>, sticky comment</p>');

                // Click Delete again, now confirming: the comment is deleted
                EmbedPage.commentToolbarButton(rootId, 'Delete').click();
                EmbedConfirmDialogPage.btnOk().click();
                EmbedPage.noDialog();
                const treeDeleted =
                    // language=yaml
                    `
                    - author: Anonymous
                      subtitle: 3 hours ago, deleted by moderator just now
                      html: (deleted)
                      score: null
                      sticky: false
                    `;
                cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky').should('yamlMatch', treeDeleted);

                // The deletion persists upon reload
                cy.testSiteVisit(pagePath);
                cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky').should('yamlMatch', treeDeleted);
            });

            it('allows author to delete own comment', () => {
                // Add a comment as Commenter Two and reload the page to see it
                cy.testSiteLoginViaApi(USERS.commenterTwo);
                cy.commentAddViaApi(domainId, pagePath, null, 'Deleteme').its('body.comment.id').as('ownId');
                cy.testSiteVisit(pagePath);

                // Delete the comment, confirming the operation
                cy.get<string>('@ownId').then(id => {
                    EmbedPage.commentToolbarButton(id, 'Delete').click();
                    EmbedConfirmDialogPage.isVisible('Are you sure you want to delete this comment?');
                    EmbedConfirmDialogPage.btnOk().click();
                    EmbedPage.noDialog();
                });
                const treeDeleted =
                    // language=yaml
                    `
                    - author: Anonymous
                      subtitle: 3 hours ago
                      html: <p>This is a <b>root</b>, sticky comment</p>
                    - author: Commenter Two
                      subtitle: just now, deleted by author just now
                      html: (deleted)
                    `;
                cy.commentTree('html', 'author', 'subtitle').should('yamlMatch', treeDeleted);

                // The deletion persists upon reload
                cy.testSiteVisit(pagePath);
                cy.commentTree('html', 'author', 'subtitle').should('yamlMatch', treeDeleted);
            });

            context('of comment with replies', () => {

                /** HTML of the seeded root comment. */
                const rootHtml = '<p>This is a <b>root</b>, sticky comment</p>';

                beforeEach(() => {
                    // Add a reply to the seeded root comment as Commenter Two, and a reply to that reply as Navigator
                    // Jack
                    cy.testSiteLoginViaApi(USERS.commenterTwo);
                    cy.commentAddViaApi(domainId, pagePath, rootId, 'Reply one').its('body.comment.id').as('replyId');
                    cy.testSiteLoginViaApi(USERS.jack);
                    cy.get<string>('@replyId')
                        .then(id => cy.commentAddViaApi(domainId, pagePath, id, 'Reply two'))
                        .its('body.comment.id').as('subReplyId');

                    // Login as a moderator to be able to delete others' comments
                    cy.testSiteLoginViaApi(USERS.king, pagePath);
                    cy.testSiteVerifyNumComments(3);
                });

                /** Delete the comment with the given ID using its toolbar button, confirming the operation. */
                const deleteComment = (id: string) => {
                    EmbedPage.commentToolbarButton(id, 'Delete').click();
                    EmbedConfirmDialogPage.btnOk().click();
                    EmbedPage.noDialog();
                };

                context('when deleted comments are shown', () => {

                    it('turns comment into a placeholder, retaining its replies', () => {
                        // Delete the intermediate reply
                        cy.get<string>('@replyId').then(id => deleteComment(id));

                        // Its text and controls are gone, but the comment itself, and its reply, stay in the tree
                        const tree =
                            // language=yaml
                            `
                            - author: Anonymous
                              subtitle: 3 hours ago
                              html: ${rootHtml}
                              deleted: false
                              children:
                              - author: Commenter Two
                                subtitle: just now, deleted by moderator just now
                                html: (deleted)
                                deleted: true
                                children:
                                - author: Navigator Jack
                                  subtitle: just now
                                  html: <p>Reply two</p>
                                  deleted: false
                            `;
                        cy.commentTree('author', 'subtitle', 'html', 'deleted').should('yamlMatch', tree);

                        // The deleted comment has no toolbar buttons anymore, whereas its reply keeps its own
                        cy.get<string>('@replyId')   .then(id => EmbedPage.commentCard(id).find('.comentario-btn').should('not.exist'));
                        cy.get<string>('@subReplyId').then(id => EmbedPage.commentToolbarButton(id, 'Reply').should('be.visible'));

                        // The comment is still counted
                        cy.testSiteVerifyNumComments(3);

                        // Everything stays the same upon reload
                        cy.testSiteVisit(pagePath);
                        cy.commentTree('author', 'subtitle', 'html', 'deleted').should('yamlMatch', tree);
                        cy.get<string>('@replyId').then(id => EmbedPage.commentCard(id).find('.comentario-btn').should('not.exist'));
                        cy.testSiteVerifyNumComments(3);
                    });
                });

                context('when deleted comments are hidden', () => {

                    beforeEach(() => {
                        cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.showDeletedComments]: false});

                        // Reload the page for the new setting to take effect
                        cy.testSiteVisit(pagePath);
                        cy.testSiteVerifyNumComments(3);
                    });

                    it('removes comment and its replies', () => {
                        // Delete the intermediate reply
                        cy.get<string>('@replyId').then(id => deleteComment(id));

                        // Both the comment and its reply vanish from the tree, leaving only the root comment
                        const tree =
                            // language=yaml
                            `
                            - author: Anonymous
                              html: ${rootHtml}
                            `;
                        cy.commentTree('author', 'html').should('yamlMatch', tree);
                        cy.get<string>('@replyId')   .then(id => EmbedPage.commentCard(id).should('not.exist'));
                        cy.get<string>('@subReplyId').then(id => EmbedPage.commentCard(id).should('not.exist'));

                        // Neither comment is counted anymore
                        cy.testSiteVerifyNumComments(1);

                        // Upon reload the backend filters out the deleted comment and its orphaned reply, too
                        cy.testSiteVisit(pagePath);
                        cy.commentTree('author', 'html').should('yamlMatch', tree);
                        cy.get<string>('@replyId')   .then(id => EmbedPage.commentCard(id).should('not.exist'));
                        cy.get<string>('@subReplyId').then(id => EmbedPage.commentCard(id).should('not.exist'));
                        cy.testSiteVerifyNumComments(1);
                    });

                    it('removes entire thread when its root comment is deleted', () => {
                        // Delete the root comment
                        deleteComment(rootId);

                        // The whole thread is gone, and so is the comment count
                        cy.commentTree('html').should('be.empty');
                        cy.testSiteVerifyNumComments(0);

                        // The same after a reload: the page is left with no comments at all
                        cy.testSiteVisit(pagePath);
                        cy.commentTree('html').should('be.empty');
                        cy.testSiteVerifyNumComments(0);

                        // Commenting is still possible
                        EmbedPage.addCommentPlaceholder().should('be.visible');
                    });
                });
            });
        });
    });
});
