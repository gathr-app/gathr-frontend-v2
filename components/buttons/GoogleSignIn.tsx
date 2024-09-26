import React, { useState } from "react"

import { Pressable, Text } from "react-native";
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import auth from '@react-native-firebase/auth';
import { styled } from "nativewind";
import { useGlobalContext } from "@/app/_layout";
import { handleError } from "@/utils/helpers";
import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { IsLoggedIn, UserProps } from "@/utils/interfaces";
import { StackAnimationTypes } from "react-native-screens";

const Button = styled(Pressable);

GoogleSignin.configure({
    webClientId: "652206325222-903838blmck91n1clugs1i16pb9n2dlv.apps.googleusercontent.com",
});


const onGoogleButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps | null>>, setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>) => Promise<void> = async (setIsLoggedIn, setUser, setNavigationAnimation) => {
    try {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const userInfo = await GoogleSignin.signIn();
        if (userInfo.type === "cancelled") { return; }
        const idToken = userInfo?.data?.idToken;
        if (!idToken) {
            throw new Error("ID token undefined");
        }
        const googleCredential = auth.GoogleAuthProvider.credential(idToken);
        const signInResult = await auth().signInWithCredential(googleCredential);
        setUser({
            name: signInResult.user.displayName ?? "Unnamed",
            idToken: idToken
        });
        setNavigationAnimation("fade");
        setIsLoggedIn("yes");
    } catch (error) {
        handleError(error);
    }
}

const GoogleSignIn = () => {

    const [isPressed, setIsPressed] = useState(false);
    const { setIsLoggedIn, setUser, setNavigationAnimation, isLoggedIn } = useGlobalContext();

    return (
        <Button
            onPress={() => { onGoogleButtonPress(setIsLoggedIn, setUser, setNavigationAnimation); }}
            onPressIn={() => { setIsPressed(true); }}
            onPressOut={() => { setIsPressed(false); }}
            className={`w-4/5 bg-blue1 p-4 rounded-md items-center mx-auto ${isPressed ? "opacity-70" : ""}`}
        >
            <Text className="text-appForeground">{isLoggedIn}</Text>
        </Button>
    );
};

export default GoogleSignIn