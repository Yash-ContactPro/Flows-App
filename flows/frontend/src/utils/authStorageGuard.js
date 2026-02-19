const AUTH_KEYS = new Set(["auth-tokens", "xx-max-bit"]);

let initialized = false;

export const initAuthStorageGuard = (logout) => {
  if (initialized) return;
  initialized = true;

  let hasLoggedOut = false;

  const safeLogout = () => {
    if (hasLoggedOut) return;
    hasLoggedOut = true;
    logout();
  };

  // ---------- cross-tab ----------
  const onStorage = (e) => {
    if (
      e.storageArea === localStorage &&
      AUTH_KEYS.has(e.key) &&
      e.newValue === null
    ) {
      safeLogout();
    }
  };

  window.addEventListener("storage", onStorage);

  // ---------- same-tab (devtools-safe) ----------
  const originalRemoveItem = localStorage.removeItem;

  if (!localStorage.__authGuardPatched) {
    localStorage.__authGuardPatched = true;

    localStorage.removeItem = function (key) {
      if (AUTH_KEYS.has(key)) {
        safeLogout();
      }
      return originalRemoveItem.apply(this, arguments);
    };
  }
};
