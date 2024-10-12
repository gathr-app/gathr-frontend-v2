// import React, { useState } from "react"

// import { ActivityIndicator, Pressable, Text } from "react-native";
// import { GoogleSignin } from '@react-native-google-signin/google-signin';
// import auth from '@react-native-firebase/auth';
// import { styled } from "nativewind";
// import { useGlobalContext } from "@/app/_layout";
// import { handleError } from "@/utils/helpers";
// import { IsLoggedIn, UserProps } from "@/utils/interfaces";
// import { StackAnimationTypes } from "react-native-screens";

// const Button = styled(Pressable);

// GoogleSignin.configure();


// const onGoogleButtonPress: (setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>, setUser: React.Dispatch<React.SetStateAction<UserProps>>, setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>) => Promise<void> = async (setIsLoggedIn, setUser, setNavigationAnimation) => {
//     try {
//         await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
//         const userInfo = await GoogleSignin.signIn();
//         if (userInfo.type === "cancelled") { return; }
//         const idToken = userInfo?.data?.idToken;
//         console.log(userInfo)
//         if (!idToken) {
//             throw new Error("ID token undefined");
//         }
//         const googleCredential = auth.GoogleAuthProvider.credential(idToken);
//         const signInResult = await auth().signInWithCredential(googleCredential);
//         setUser((current) => {
//             return {
//                 ...current,
//                 name: signInResult.user.displayName ?? "Unnamed",
//             };
//         });
//         setNavigationAnimation("fade");
//         setIsLoggedIn("yes");
//     } catch (error) {
//         handleError(error);
//     }
// }

// const GoogleSignIn = () => {

//     const [isPressed, setIsPressed] = useState(false);
//     const [isLoading, setIsLoading] = useState(false);
//     const { setIsLoggedIn, setUser, setNavigationAnimation } = useGlobalContext();

//     return (
//         <Button
//             onPress={() => {
//                 setIsLoading(true);
//                 onGoogleButtonPress(setIsLoggedIn, setUser, setNavigationAnimation).then(() => {
//                     setIsLoading(false);
//                 });
//             }}
//             onPressIn={() => { setIsPressed(true); }}
//             onPressOut={() => { setIsPressed(false); }}
//             className={`w-4/5 bg-appForeground h-12 rounded-md items-center mx-auto ${isPressed ? "opacity-70" : ""}`}
//         >
//             {isLoading ?
//                 <ActivityIndicator className="m-auto" color={"white"} /> :
//                 <Text className="text-appPrimary my-auto">Continue With GatorLink</Text>
//             }
//         </Button>
//     );
// };

// export default GoogleSignIn