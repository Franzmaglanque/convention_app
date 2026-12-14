# Audit Report: `app/(auth)/login.tsx`

This document details the issues, bugs, and suggested improvements found during the audit of `app/(auth)/login.tsx`.

---

## 🚨 1. Critical Bugs & Issues

### A. Dead & Empty Registration Link
* **Location:** `app/(auth)/login.tsx:149-153`
* **Code:**
  ```tsx
  {/* Register Link */}
  <Pressable 
    onPress={() => router.push('/(auth)/register')}
    style={styles.registerLinkContainer}
  >
  </Pressable>
  ```
* **The Issue:** The `<Pressable>` element is completely empty (no child components or text). As a result, it is completely invisible and non-interactive.
* **Moreover:** The route `/(auth)/register` (which maps to `app/(auth)/register.tsx`) **does not exist** in the project. If a user did manage to click it, they would experience a routing error or see a 404 screen.
* **Fix / Recommendation:** 
  * If registration is not supported, remove this block entirely and clean up the unused styles.
  * If registration is supported, implement `/app/(auth)/register.tsx` and populate the `<Pressable>` using the defined styles:
    ```tsx
    <Pressable 
      onPress={() => router.push('/(auth)/register')}
      style={styles.registerLinkContainer}
    >
      <Text style={styles.registerText}>
        Don't have an account? <Text style={styles.registerTextHighlight}>Register here</Text>
      </Text>
    </Pressable>
    ```

### B. `sessionMessage` Is Never Displayed (Missing UX Feedback)
* **Location:** `app/(auth)/login.tsx:31-39` & `lib/api/client.ts:55`
* **The Issue:** The Axios response interceptor redirects users back to login on `401 Unauthorized` and populates `sessionMessage` in the auth store (e.g., `"Your session has expired. Please log in again."`):
  ```typescript
  useAuthStore.getState().logout('Your session has expired. Please log in again.');
  router.replace('/(auth)/login');
  ```
  Inside the login screen, `sessionMessage` is successfully extracted from the store and is cleared on unmount, but it is **never actually rendered or displayed** to the user in any form (such as a toast, error text, or banner).
* **Fix / Recommendation:** Trigger a toast notification on mount if a message is present in the store:
  ```typescript
  useEffect(() => {
    if (sessionMessage) {
      showError(sessionMessage);
      clearSessionMessage();
    }
  }, [sessionMessage]);
  ```

---

## 🧹 2. Code Cleanliness & Redundancies

### A. Unused Destructured Store State
* **Location:** `app/(auth)/login.tsx:31`
* **Code:**
  ```typescript
  const { isAuthenticated, sessionMessage, clearSessionMessage } = useAuthStore();
  ```
* **The Issue:** `isAuthenticated` is extracted but never used in the component. Redirection of authenticated users is already handled globally in `app/(auth)/_layout.tsx` using the `useAuth()` hook.
* **Fix / Recommendation:** Remove `isAuthenticated` from the destructuring assignment.

### B. Unused Styles in StyleSheet
* **Location:** `app/(auth)/login.tsx:269-276`
* **Code:**
  ```typescript
  registerText: {
    fontSize: 14,
    color: COLORS.textLight,
  },
  registerTextHighlight: {
    color: COLORS.puregoldGreen,
    fontWeight: '700',
  }
  ```
* **The Issue:** Since the registration link is empty, these styles are never applied to any elements.
* **Fix / Recommendation:** Either use them in the registration prompt or delete them to keep the file clean.

---

## 🎨 3. Inconsistencies & UX Enhancements

### A. State vs. API Contract Naming Mismatch (Email vs. Username)
* **Location:** `app/(auth)/login.tsx:42-45` & `hooks/useAuth.ts:11`
* **The Issue:** The local component state is named `email`:
  ```typescript
  const [loginForm, setLoginForm] = useState({
    email: '',
    password: ''
  });
  ```
  However, the input placeholder says `"Username"`, and the React Query mutation expects `username` (as does the backend API):
  ```typescript
  loginMutation.mutate({ username: loginForm.email, password: loginForm.password }, ...)
  ```
  This discrepancy creates cognitive overhead and can lead to bugs during refactoring.
* **Fix / Recommendation:** Rename `email` to `username` inside the local state:
  ```typescript
  const [loginForm, setLoginForm] = useState({
    username: '',
    password: ''
  });
  ```

### B. Missing ScrollView in KeyboardAvoidingView
* **Location:** `app/(auth)/login.tsx:73-76`
* **The Issue:** When the soft keyboard appears on smaller mobile screens, the Login Card container can easily get squeezed or clipped because it is placed directly inside a fixed height `KeyboardAvoidingView`.
* **Fix / Recommendation:** Wrap the container inside a `ScrollView` with `contentContainerStyle` so that the inputs remain scrollable and fully accessible even when the keyboard is active.

### C. TypeScript Type Bypass (`error: any`)
* **Location:** `app/(auth)/login.tsx:62`
* **The Issue:** The `onError` function inside `loginMutation` uses the `any` type for errors:
  ```typescript
  onError: (error: any) => { ... }
  ```
* **Fix / Recommendation:** Type the error properly using your application's defined Axios/error types to maintain type safety.

---

*Report compiled on: 2026-05-28*
