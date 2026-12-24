import { address, oneOf, page, someOf, text } from './address';
import { KINDS, SORTS } from './items';

/** /catalog?q=сигма&kind=phone&kind=laptop&sort=cheap&page=2 */
export const catalogAddress = address({ q: text(), kind: someOf(KINDS), sort: oneOf(SORTS), page: page() });
