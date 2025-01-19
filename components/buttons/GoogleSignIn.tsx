import React, { useState } from "react"
import { Pressable, Text, TouchableOpacity } from "react-native";
import auth from "@react-native-firebase/auth";
import { useRouter, Router } from "expo-router";
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { useGlobalContext } from "@/app/_layout";
import { handleError } from "@/utils/helpers";
import { IsLoggedIn, UserProps } from "@/utils/interfaces";
import { StackAnimationTypes } from "react-native-screens";
import { setUserFromAuthUser } from "@/utils/user";
import { Spinner } from "../progress";
import PossiblyDisabledButton from "./PossiblyDisabledButton";

GoogleSignin.configure({
  hostedDomain: "ufl.edu",
  webClientId: "4680074343-bktueod0dij0j520at9k2ho8hkde3q9l.apps.googleusercontent.com"
});

const onGoogleButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps>>, setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>, router: Router) => Promise<void> = async (setIsLoggedIn, setUser, setNavigationAnimation, router) => {
  try {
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
    setIsLoggedIn("partial");
  } catch (error) {
    handleError(error);
  }
}

const GoogleSignIn = () => {

  const { setIsLoggedIn, setUser, setNavigationAnimation } = useGlobalContext();
  const router = useRouter();

  return (
    <PossiblyDisabledButton className="w-4/5 h-12 mx-auto items-center justify-center" text="Continue With GatorLink" disabled={false} action={async () => {
      await onGoogleButtonPress(setIsLoggedIn, setUser, setNavigationAnimation, router);
    }} />
  );
};

export default GoogleSignIn;