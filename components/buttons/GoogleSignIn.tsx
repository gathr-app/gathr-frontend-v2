import auth from "@react-native-firebase/auth";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import React, { useEffect, useState } from "react";
import * as Haptics from "expo-haptics";

import { useGlobalContext } from "@/app/_layout";
import { getUniversityDomain, handleError } from "@/utils/helpers";
import { IsLoggedIn, UserProps } from "@/utils/interfaces";
import { setUserFromAuthUser } from "@/utils/user";
import PossiblyDisabledButton from "./PossiblyDisabledButton";
import { createUser } from "@/utils/api/user";
import * as Application from "expo-application";
import * as WebBrowser from "expo-web-browser";
import { Linking, Platform, Text, TouchableOpacity, View } from "react-native";
import { MetadataHandler } from "@/utils/api/metadata";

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
  const [showTroubleSigningIn, setShowTroubleSigningIn] = useState(false);

  useEffect(() => {
    if (auth().currentUser && user.email) { // wait for user state update to reflect
      setIsLoggedIn("yes");
    }
  }, [user])

  const onGoogleButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps>>) => Promise<void> = async (setIsLoggedIn, setUser) => {
    try {
      setShowTroubleSigningIn(false);
      const domain = domains[textIdx!];
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      if (domain === "gmail.com") {
        await auth().signInWithEmailAndPassword("gathrappstore@gmail.com", "verification"); // for app store review
      } else {
        let clientId: string;
        if (Application.applicationId?.includes("dev")) {
          clientId = "505858820465-0moqnamh257mfloob740tissf9a5f6ii.apps.googleusercontent.com";
        } else {
          const prodClientId = await MetadataHandler.getMetadataItem("prodGoogleWebClientId");
          if (prodClientId === null) {
            throw new Error("Failed to retrieve Google web client ID");
          }
          clientId = prodClientId;
        }
        if (Platform.OS === "android") {
          GoogleSignin.configure({
            hostedDomain: domain,
            webClientId: clientId,
          });
          const potentialUserEmail = GoogleSignin.getCurrentUser()?.user.email;
          if (potentialUserEmail && getUniversityDomain(potentialUserEmail) !== domain) {
            await GoogleSignin.signOut(); // on android, the user is not prompted if already signed in, so we need to remove accidental sign-ins with the wrong domain
          }
          await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
          const userInfo = await GoogleSignin.signIn();
          if (userInfo.type === "cancelled") { return; }
          const idToken = userInfo?.data?.idToken;
          if (!idToken) {
            throw new Error("ID token undefined");
          }
          if (getUniversityDomain(userInfo.data.user.email) !== domain) {
            throw new Error(`Please sign in with an account from ${domain}!`);
          }
          const googleCredential = auth.GoogleAuthProvider.credential(idToken);
          await auth().signInWithCredential(googleCredential);
        } else {

          const redirectUri = "https://getgathr.app/googleoauth"

          const state = Math.random().toString(36).substring(2); // CSRF token
          const nonce = Math.random().toString(36).substring(2);

          const authUrl =
            `https://accounts.google.com/o/oauth2/v2/auth?` +
            `client_id=${encodeURIComponent(clientId)}` +
            `&redirect_uri=${encodeURIComponent(redirectUri)}` +
            `&response_type=id_token` +        // implicit flow — gives access_token directly
            `&scope=${encodeURIComponent("openid email profile")}` +
            `&hd=${encodeURIComponent(domain)}` +  // hosted domain restriction
            `&state=${state}` +
            `&nonce=${nonce}` + 
            '&prompt=select_account';

          const result = await WebBrowser.openAuthSessionAsync(authUrl);

          if (result.type !== "success") {
            if (Platform.OS === "ios" && domain === "ufl.edu") {
              setShowTroubleSigningIn(true);
            }
            return; // user cancelled or error
          }

          const queryString = result.url.split("?")[1] ?? "";
          const params = Object.fromEntries(new URLSearchParams(queryString));

          if (params.state !== state) {
            throw new Error("OAuth state mismatch");
          }

          const idToken = params.id_token;
          if (!idToken) {
            throw new Error("No id token returned");
          }

          const googleCredential = auth.GoogleAuthProvider.credential(idToken);

          const payload = JSON.parse(atob(idToken.split(".")[1]));
          if (getUniversityDomain(payload.email) !== domain) {
            throw new Error(`Please sign in with an account from ${domain}!`);
          }

          await auth().signInWithCredential(googleCredential);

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
    <View className="w-4/5 mx-auto">
      <PossiblyDisabledButton className="w-full h-12 items-center justify-center" text={buttonTexts[textIdx === null ? 0 : textIdx + 1]} disabled={textIdx === null} action={async () => {
        await onGoogleButtonPress(setIsLoggedIn, setUser);
      }} />
      {showTroubleSigningIn && (
        <TouchableOpacity
          className="mt-2 self-center"
          onPress={() => {
            MetadataHandler.getMetadataItem("contactNumber").then((contactNumber) => {
              if (contactNumber === null) return;
              const body = encodeURIComponent("I'm having trouble signing into Gathr. Description of the issue:");
              Linking.openURL(`sms:${contactNumber}?body=${body}`);
            });
          }}
        >
          <Text className="text-appSecondary underline italic">Trouble signing in?</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

export default GoogleSignIn;