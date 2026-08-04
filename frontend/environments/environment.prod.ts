import { languages } from './languages';

export const environment = {
    production:  true,
    apiBasePath: '/api', // Must be a relative or a schema-less URL to keep API calls same-origin (see the XSRF protection)
    languages,
};
