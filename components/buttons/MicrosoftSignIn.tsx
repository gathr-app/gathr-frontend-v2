import React, { useMemo, useState } from "react"

import { ActivityIndicator, Pressable, Text } from "react-native";
import auth from "@react-native-firebase/auth";
import { styled } from "nativewind";
import { useGlobalContext } from "@/app/_layout";
import { handleError } from "@/utils/helpers";
import { IsLoggedIn, UserProps } from "@/utils/interfaces";
import { StackAnimationTypes } from "react-native-screens";

const Button = styled(Pressable);

const microsoftProvider: any = new auth.OAuthProvider("microsoft.com");
microsoftProvider.addScope("User.Read");
microsoftProvider.addScope("Calendars.ReadWrite.Shared");
microsoftProvider.setCustomParameters({
    prompt: "consent",
    domain_hint: "ufl.edu",
});

const onGoogleButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps>>, setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>) => Promise<void> = async (setIsLoggedIn, setUser, setNavigationAnimation) => {
    try {
        await auth().signInWithPopup(microsoftProvider);
        const currentUser = auth().currentUser;
        if (currentUser === undefined) {
            throw new Error("Failed to retrieve user details");
        }
        const email = currentUser?.email;
        const name = currentUser?.displayName;
        if (!email || !name) {
            throw new Error("Could not retrieve either name or email");
        }
        console.log("DONE")
        // const name = ""
        // const email = ""
        // await new Promise(res => setTimeout(res, 1500))
        setUser((current) => {
            return {
                ...current,
                name: name,
                email: email,
            };
        });
        setNavigationAnimation("fade");
        setIsLoggedIn("yes");
    } catch (error) {
        const msg = (error as Error)?.message as string | undefined;
        if (msg?.includes("auth/invalid-credential") || msg?.includes("auth/popup-closed-by-user")) { return; }
        handleError(error);
    }
}

const MicrosoftSignIn = () => {

    const [isPressed, setIsPressed] = useState(false);
    const [isAuthLoading, setIsAuthLoading] = useState(false);
    const { setIsLoggedIn, setUser, setNavigationAnimation } = useGlobalContext();

    return (
        <Button
            onPress={() => {
                if (isAuthLoading) { return; }
                setIsAuthLoading(true);
                onGoogleButtonPress(setIsLoggedIn, setUser, setNavigationAnimation).then(() => {
                    console.log("End")
                    setIsAuthLoading(false);
                });
            }}
            onPressIn={() => { setIsPressed(true); }}
            onPressOut={() => { setIsPressed(false); }}
            className={`w-4/5 bg-appForeground h-12 rounded-md items-center mx-auto ${isPressed ? "opacity-70" : ""}`}
        >
            {isAuthLoading ?
                <ActivityIndicator className="m-auto" color={"white"} /> :
                <Text className="text-appPrimary my-auto">Continue With GatorLink</Text>
            }
        </Button>
    );
};

export default MicrosoftSignIn;