context('API', () => {

    before(cy.backendReset);

    context('XSRF protection', () => {

        /** Post to the given endpoint with an empty body, adding the provided cross-origin related headers. */
        const post = (url: string, headers: Record<string, string>) =>
            cy.request({method: 'POST', url, body: {}, headers, failOnStatusCode: false});

        it('rejects a cross-site call to the AuthSignup endpoint', () =>
            post('/api/auth/profile', {'Sec-Fetch-Site': 'cross-site', Origin: 'http://evil.example.org'})
                .then(r => {
                    expect(r.status).eq(403);
                    expect(r.body.id)     .eq('xsrf-check-failed');
                    expect(r.body.message).eq('Cross-origin request rejected');
                    expect(r.body.details).not.empty;
                }));

        it('rejects a same-site call to the AuthSignup endpoint', () =>
            post('/api/auth/profile', {'Sec-Fetch-Site': 'same-site', Origin: 'http://sub.localhost:8080'})
                .then(r => {
                    expect(r.status)  .eq(403);
                    expect(r.body.id) .eq('xsrf-check-failed');
                }));

        it('rejects a call with a foreign Origin and no Sec-Fetch-Site', () =>
            post('/api/auth/profile', {Origin: 'http://evil.example.org'})
                .then(r => {
                    expect(r.status)  .eq(403);
                    expect(r.body.id) .eq('xsrf-check-failed');
                }));

        it('allows a same-origin call to the AuthSignup endpoint', () =>
            // The call passes the XSRF check and gets rejected by the request validation instead
            post('/api/auth/profile', {'Sec-Fetch-Site': 'same-origin'})
                .then(r => {
                    expect(r.status).eq(422);
                    expect(r.body.id).not.eq('xsrf-check-failed');
                }));

        it('allows a call without Sec-Fetch-Site and Origin', () =>
            post('/api/auth/profile', {})
                .then(r => {
                    expect(r.status).eq(422);
                    expect(r.body.id).not.eq('xsrf-check-failed');
                }));

        it('exempts the embed endpoints, which are cross-site by design', () =>
            // The call passes the XSRF check and gets rejected by the request validation instead
            post('/api/embed/comments/counts', {'Sec-Fetch-Site': 'cross-site', Origin: 'http://evil.example.org'})
                .then(r => {
                    expect(r.status).eq(422);
                    expect(r.body.id).not.eq('xsrf-check-failed');
                }));
    });
});
