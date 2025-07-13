import auth from "@react-native-firebase/auth";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import React, { useEffect } from "react";
import * as Haptics from "expo-haptics";

import { useGlobalContext } from "@/app/_layout";
import { getUniversityDomain, handleError } from "@/utils/helpers";
import { IsLoggedIn, UserProps } from "@/utils/interfaces";
import { setUserFromAuthUser } from "@/utils/user";
import PossiblyDisabledButton from "./PossiblyDisabledButton";
import { createUser } from "@/utils/api/user";
import { getFunctions } from "@react-native-firebase/functions";

const buttonTexts = [
  "Continue",
  "Continue With GatorLink",
  "Continue Anonymously",
];

const domains = [
  "ufl.edu",
  "gmail.com",
];

const GoogleSignIn: React.FC<{ textIdx: number | null }> = ({ textIdx }) => {

  const { setIsLoggedIn, user, setUser } = useGlobalContext();

  useEffect(() => {
    if (auth().currentUser && user.email) { // wait for user state update to reflect
      setIsLoggedIn("yes");
    }
  }, [user])

  const onGoogleButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps>>) => Promise<void> = async (setIsLoggedIn, setUser) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      if (domains[textIdx!] === "gmail.com") {
        await auth().signInWithEmailAndPassword("gathrappstore@gmail.com", "verification"); // for app store review
      } else {
        GoogleSignin.configure({
          hostedDomain: domains[textIdx!],
          webClientId: "505858820465-b152etrn1eakjb6o30def5rtvugj7m2n.apps.googleusercontent.com"
        });
        const potentialUserEmail = GoogleSignin.getCurrentUser()?.user.email;
        if (potentialUserEmail && getUniversityDomain(potentialUserEmail) !== domains[textIdx!]) {
          await GoogleSignin.signOut(); // on android, the user is not prompted if already signed in, so we need to remove accidental sign-ins with the wrong domain
        }
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const userInfo = await GoogleSignin.signIn();
        if (userInfo.type === "cancelled") { return; }
        const idToken = userInfo?.data?.idToken;
        if (!idToken) {
          throw new Error("ID token undefined");
        }
        if (getUniversityDomain(userInfo.data.user.email) !== domains[textIdx!]) {
          throw new Error(`Please sign in with an account from ${domains[textIdx!]}!`);
        }
        const googleCredential = auth.GoogleAuthProvider.credential(idToken);
        const userCredential = await auth().signInWithCredential(googleCredential);
        if (userCredential.additionalUserInfo?.isNewUser) {
          await getFunctions().httpsCallable("setOrgClaimsIfPresent")();
        }
      }
      const currentUser = auth().currentUser;
      if (currentUser === null) {
        throw new Error("Failed to retrieve user details");
      }
      await createUser();
      await setUserFromAuthUser(currentUser, setUser);
      await new Promise((res) => setTimeout(res, 3000)); // persist the spinner a bit longer to prevent bug by click spam
    } catch (error) {
      handleError(error);
    }
  };

  return (
    <PossiblyDisabledButton className="w-4/5 h-12 mx-auto items-center justify-center" text={buttonTexts[textIdx === null ? 0 : textIdx + 1]} disabled={textIdx === null} action={async () => {
      await onGoogleButtonPress(setIsLoggedIn, setUser);
    }} />
  );
};

export default GoogleSignIn;