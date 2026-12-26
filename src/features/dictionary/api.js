// The Worker is accessed through the same-origin Vite proxy in this mode.
export const dictionaryApi = import.meta.env?.DEV &&
  import.meta.env.MODE === 'dictionary-worker'
  ? '/api/v1/'
  : 'https://dict.minhqnd.com/api/v1/'
