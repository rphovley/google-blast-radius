import source from '../../../../bookmarklet/copy-connections.js?raw'
import { REPO_URL } from '../../links'

export const BOOKMARKLET_SOURCE_URL = `${REPO_URL}/blob/main/bookmarklet/copy-connections.js`
export const GOOGLE_CONNECTIONS_URL = 'https://myaccount.google.com/connections'

export const bookmarkletHref = `javascript:${encodeURIComponent(source.trim())}`
