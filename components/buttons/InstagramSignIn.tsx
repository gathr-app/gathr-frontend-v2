import { View, Text, Pressable } from "react-native"
import React, { useState } from "react"
import { SvgProps } from "react-native-svg";
import { styled } from "nativewind";
import auth from "@react-native-firebase/auth";

import { handleInstagramOauth } from "@/utils/api/oauth";
import { useGlobalContext } from "@/app/_layout";
import { Icons } from "@/utils/constants";
import { retrieveInstagramProfile } from "@/utils/api/instagram";
import { Spinner } from "../progress";

const Button = styled(Pressable);
const InstagramIcon = Icons.instagram as React.FC<SvgProps>

const InstagramSignIn: React.FC<{isLoading: boolean, setIsLoading: React.Dispatch<React.SetStateAction<boolean>>}> = ({ isLoading, setIsLoading }) => {

  const { setUser } = useGlobalContext();
  const [isPressed, setIsPressed] = useState(false);

  return (
    <View className="w-screen">
      <Button
        onPress={() => {
          const handleAsync = async () => {
            setIsLoading(true);
            const igOauthResponse = await handleInstagramOauth();
            if (igOauthResponse === null) { return; }
            const igProfileDetails = await retrieveInstagramProfile(igOauthResponse.access_token);
            if (igProfileDetails === null) { return; }
            setUser((current) => ({
              ...current,
              igUserId: igProfileDetails.userId,
              igToken: igOauthResponse.access_token,
              igPictureUrl: igProfileDetails.profilePictureUrl,
              igUsername: igProfileDetails.username,
            }));
          };
          if (isLoading) { return; }
          handleAsync().then(() => {
            setIsLoading(false);
            auth().currentUser?.getIdTokenResult(true); // force token update for next app load
          });
        }}
        onPressIn={() => { setIsPressed(true); }}
        onPressOut={() => { setIsPressed(false); }}
        className={`relative flex-row w-4/5 h-12 bg-appForeground rounded-md items-center mx-auto ${isPressed ? "opacity-70" : ""}`}
      >
        {isLoading ?
          <>
            <Text className="text-appPrimary mx-auto italic">Signing you in... Hang tight!</Text>
            <Spinner />
          </> :
          <>
            <InstagramIcon className="absolute left-4 text-appPrimary" />
            <Text className="text-appPrimary mx-auto">Connect Instagram</Text>
          </>
        }
      </Button>
    </View>
  )
}

export default InstagramSignIn;