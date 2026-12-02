import { useRef, useState } from "react";
import Header from "../components/Header";
import { checkValidData } from "../utils/validate";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { auth } from "../utils/firebase";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { addUser } from "../utils/userSlice";
import { LOGIN_BACKGROUND, USER_AVATAR } from "../utils/constants";
import { useAuth } from "../context/AuthContext";

function formatAuthError(errorCode) {
  switch (errorCode) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Incorrect email or password. Please try again.";
    case "auth/email-already-in-use":
      return "This email is already in use. Please sign in instead.";
    case "auth/weak-password":
      return "Password is too weak. Please use at least 8 characters with a mix of symbols.";
    case "auth/too-many-requests":
      return "Access temporarily disabled due to many failed attempts. Please try again later.";
    default:
      return "Authentication failed. Please verify your details and try again.";
  }
}

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { sessionError, clearSessionError } = useAuth();

  const [isSignInForm, setIsSignInForm] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const name = useRef(null);
  const email = useRef(null);
  const password = useRef(null);

  const toggleSigninForm = () => {
    setIsSignInForm(!isSignInForm);
    setErrorMessage(null);
    clearSessionError?.();
  };

  const handleButtonClick = async () => {
    clearSessionError?.();
    const emailVal = email.current?.value || "";
    const passwordVal = password.current?.value || "";
    const nameVal = name.current?.value || "";

    const message = checkValidData(emailVal, passwordVal, nameVal, isSignInForm);
    setErrorMessage(message);
    if (message) return;

    setIsLoading(true);

    if (!isSignInForm) {
      // Sign up logic
      try {
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          emailVal,
          passwordVal
        );
        const user = userCredential.user;

        await updateProfile(user, {
          displayName: nameVal || "Netflix Explorer",
          photoURL: USER_AVATAR,
        });

        const currentUser = auth.currentUser || user;
        dispatch(
          addUser({
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
          })
        );

        navigate("/browse");
      } catch (error) {
        setErrorMessage(formatAuthError(error.code));
      } finally {
        setIsLoading(false);
      }
    } else {
      // Sign in logic
      try {
        await signInWithEmailAndPassword(auth, emailVal, passwordVal);
        navigate("/browse");
      } catch (error) {
        setErrorMessage(formatAuthError(error.code));
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-black">
      <Header />
      <div className="fixed inset-0 w-full h-full -z-10">
        <img
          className="w-full h-full object-cover"
          src={LOGIN_BACKGROUND}
          alt="background"
        />
        <div className="absolute inset-0 bg-black/60" />
      </div>
      <form
        onSubmit={(e) => e.preventDefault()}
        className="w-11/12 md:w-4/12 lg:w-3/12 absolute bg-black p-8 md:p-12 my-28 mx-auto right-0 left-0 text-white bg-opacity-80 rounded-lg shadow-2xl"
      >
        <h1 className="font-bold text-3xl py-4">
          {isSignInForm ? "Sign In" : "Sign Up"}
        </h1>
        {!isSignInForm && (
          <input
            ref={name}
            type="text"
            placeholder="Full Name"
            className="p-3 my-3 w-full bg-gray-700/80 rounded border border-gray-600 focus:outline-none focus:border-red-600"
          />
        )}
        <input
          ref={email}
          type="email"
          placeholder="Email address"
          className="p-3 my-3 w-full bg-gray-700/80 rounded border border-gray-600 focus:outline-none focus:border-red-600"
        />
        <input
          ref={password}
          type="password"
          placeholder="Password"
          className="p-3 my-3 w-full bg-gray-700/80 rounded border border-gray-600 focus:outline-none focus:border-red-600"
        />
        {(errorMessage || sessionError) && (
          <p role="alert" className="text-red-500 font-medium text-sm py-2">
            {errorMessage || sessionError}
          </p>
        )}
        <button
          onClick={handleButtonClick}
          disabled={isLoading}
          className="p-3 my-5 bg-red-600 hover:bg-red-700 disabled:bg-red-800 disabled:cursor-not-allowed font-semibold w-full rounded-md transition"
        >
          {isLoading ? "Please wait..." : isSignInForm ? "Sign In" : "Sign Up"}
        </button>
        <p
          className="py-2 text-gray-400 hover:underline cursor-pointer text-sm"
          onClick={toggleSigninForm}
        >
          {isSignInForm
            ? "New to Netflix? Sign up now."
            : "Already have an account? Sign In now."}
        </p>
      </form>
    </div>
  );
};

export default Login;
