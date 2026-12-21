// Applies the reader's saved role before the page is painted, so the menu doesn't flicker.
export const ROLE_KEY = 'krateo-docs-role';
export const roleScript = `try{var r=localStorage.getItem('${ROLE_KEY}');if(r)document.documentElement.dataset.role=r}catch(e){}`;
