/** False for copies that run from a plain file host. There is no server there, so there can be no accounts, and the app
    does not pretend otherwise. */
export const ACCOUNTS = import.meta.env.VITE_ACCOUNTS !== 'off';

const address = (import.meta.env.VITE_APP_URL as string | undefined) ?? '';
/** Where the real app with accounts runs. A plain copy that knows it is only the front door: everything past the home page
    opens there. Empty for none, otherwise without a slash at the end. */
export const APP_URL = ACCOUNTS ? '' : address.replace(/\/+$/, '');

/** Whether visitors have to sign in before they can work, here or at the other address. */
export const GATED = ACCOUNTS || !!APP_URL;
