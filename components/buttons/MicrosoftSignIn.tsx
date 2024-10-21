import React, { useMemo, useState } from "react"

import { Pressable, Text } from "react-native";
import auth from "@react-native-firebase/auth";
import { styled } from "nativewind";
import { useGlobalContext } from "@/app/_layout";
import { handleError } from "@/utils/helpers";
import { InstagramDetails, IsLoggedIn, UserProps } from "@/utils/interfaces";
import { StackAnimationTypes } from "react-native-screens";
import { setUserFromAuthUser } from "@/utils/user";
import { Spinner } from "../progress";

const Button = styled(Pressable);

const microsoftProvider: any = new auth.OAuthProvider("microsoft.com");
microsoftProvider.addScope("openid");
microsoftProvider.addScope("email");
microsoftProvider.addScope("profile");
microsoftProvider.addScope("offline_access");
microsoftProvider.addScope("User.Read");
microsoftProvider.addScope("Calendars.ReadWrite.Shared");
microsoftProvider.setCustomParameters({
    prompt: "consent",
    domain_hint: "ufl.edu",
});

const onMsftButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps>>, setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>) => Promise<void> = async (setIsLoggedIn, setUser, setNavigationAnimation) => {
    try {
        const res = await auth().signInWithPopup(microsoftProvider);
        console.log(JSON.stringify(res));
        const currentUser = auth().currentUser;
        if (currentUser === null) {
            throw new Error("Failed to retrieve user details");
        }
        await setUserFromAuthUser(currentUser, setUser);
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
                onMsftButtonPress(setIsLoggedIn, setUser, setNavigationAnimation).then(() => {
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
        </Button>
    );
};

export default MicrosoftSignIn;