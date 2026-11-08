/**
 * Validates user authentication inputs (email, password, and optional full name).
 *
 * @param {string} email
 * @param {string} password
 * @param {string|null} name
 * @param {boolean} isSignIn
 * @returns {string|null} Error message or null if valid
 */
export const checkValidData = (email, password, name = null, isSignIn = true) => {
  if (!isSignIn && name !== null) {
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      return "Please enter a valid full name (at least 2 characters).";
    }
  }

  const isEmailValid = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(
    email?.trim() || ""
  );

  // 8-20 characters, at least 1 uppercase, 1 lowercase, 1 digit, 1 special character
  const isPasswordValid =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,20}$/.test(
      password || ""
    );

  if (!isEmailValid) return "Invalid Email address.";
  if (!isPasswordValid)
    return "Password must be 8-20 characters, with uppercase, lowercase, number, and special character.";

  return null;
};
