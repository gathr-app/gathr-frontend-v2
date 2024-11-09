import React, { useState } from "react"
import { Pressable, Text } from "react-native";
import auth from "@react-native-firebase/auth";
import { useRouter, Router } from "expo-router";
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { useGlobalContext } from "@/app/_layout";
import { handleError } from "@/utils/helpers";
import { IsLoggedIn, UserProps } from "@/utils/interfaces";
import { StackAnimationTypes } from "react-native-screens";
import { setUserFromAuthUser } from "@/utils/user";
import { Spinner } from "../progress";

GoogleSignin.configure({
  hostedDomain: "ufl.edu",
});

const onGoogleButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps>>, setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>, router: Router) => Promise<void> = async (setIsLoggedIn, setUser, setNavigationAnimation, router) => {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const userInfo = await GoogleSignin.signIn();
    if (userInfo.type === "cancelled") { return; }
    const idToken = userInfo?.data?.idToken;
    console.log(userInfo)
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

  const [isPressed, setIsPressed] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const { setIsLoggedIn, setUser, setNavigationAnimation } = useGlobalContext();
  const router = useRouter();

  return (
    <Pressable
      onPress={() => {
        if (isAuthLoading) { return; }
        setIsAuthLoading(true);
        onGoogleButtonPress(setIsLoggedIn, setUser, setNavigationAnimation, router).then(() => {
          setIsAuthLoading(false);
        });
      }}
      onPressIn={() => { setIsPressed(true); }}
      onPressOut={() => { setIsPressed(false); }}
      className={`w-4/5 bg-appForeground h-12 rounded-md items-center mx-auto ${isPressed ? "opacity-70" : ""}`}
    >
      {isAuthLoading ?
        <Spinner /> :
        <Text className="text-appPrimary my-auto">Continue With GatorLink</Text>
      }
    </Pressable>
  );
};

export default GoogleSignIn;