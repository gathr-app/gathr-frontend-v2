import React from "react"
import auth from "@react-native-firebase/auth";
import { useRouter, Router } from "expo-router";
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { handleError } from "@/utils/helpers";
import { IsLoggedIn, UserProps } from "@/utils/interfaces";
import { StackAnimationTypes } from "react-native-screens";
import PossiblyDisabledButton from "./PossiblyDisabledButton";
import { setUserFromAuthUser } from "@/utils/user";

const buttonTexts = [
  "Continue",
  "Continue With GatorLink",
  "Continue With Email",
];

const domains = [
  "ufl.edu",
  "gmail.com",
];

const GoogleSignIn: React.FC<{ textIdx: number | null }> = ({ textIdx }) => {

  const { setIsLoggedIn, setUser, setNavigationAnimation } = useGlobalContext();
  const router = useRouter();

  const onGoogleButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps>>, setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>, router: Router) => Promise<void> = async (setIsLoggedIn, setUser, setNavigationAnimation, router) => {
    try {
      GoogleSignin.configure({
        hostedDomain: domains[textIdx!],
        webClientId: "4680074343-bktueod0dij0j520at9k2ho8hkde3q9l.apps.googleusercontent.com"
      });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const userInfo = await GoogleSignin.signIn();
      if (userInfo.type === "cancelled") { return; }
      const idToken = userInfo?.data?.idToken;
      if (!idToken) {
        throw new Error("ID token undefined");
      }
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      await auth().signInWithCredential(googleCredential);
      const currentUser = auth().currentUser;
      if (currentUser === null) {
        throw new Error("Failed to retrieve user details");
      }
      await setUserFromAuthUser(currentUser, setUser);
      // bypass azure auth in review mode, this will cause errors in calendar functionality but we simply hide them lol
      setIsLoggedIn(GlobalData.isReview ? "yes" : "partial");
      await new Promise((res) => setTimeout(res, 2000)); // persist the spinner a bit longer to prevent bug by click spam
    } catch (error) {
      handleError(error);
    }
  };

  return (
    <PossiblyDisabledButton className="w-4/5 h-12 mx-auto items-center justify-center" text={buttonTexts[textIdx === null ? 0 : textIdx + 1]} disabled={textIdx === null} action={async () => {
      await onGoogleButtonPress(setIsLoggedIn, setUser, setNavigationAnimation, router);
    }} />
  );
};

export default GoogleSignIn;