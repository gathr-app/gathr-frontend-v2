import { View, Text, Pressable } from "react-native"
import React, { useState } from "react"
import { SvgProps } from "react-native-svg";
import auth from "@react-native-firebase/auth";

import { handleInstagramOauth } from "@/utils/api/oauth";
import { useGlobalContext } from "@/app/_layout";
import { retrieveInstagramProfile } from "@/utils/api/instagram";
import { Spinner } from "../progress";
import { Icon } from "@rneui/themed";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const InstagramSignIn: React.FC<{ isLoading: boolean, setIsLoading: React.Dispatch<React.SetStateAction<boolean>> }> = ({ isLoading, setIsLoading }) => {

  const { setUser } = useGlobalContext();
  const [isPressed, setIsPressed] = useState(false);

  return (
    <View className="w-screen">
      <Pressable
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
              igDisplayName: igProfileDetails.name,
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
            <Icon
              color={colors.appPrimary}
              name="instagram"
              size={25}
              type="feather"
              containerStyle={{ position: "absolute", left: 15 }}
            />
            <Text className="text-appPrimary mx-auto">Connect Instagram</Text>
          </>
        }
      </Pressable>
    </View>
  )
}

export default InstagramSignIn;