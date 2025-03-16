import { View, Text, TouchableOpacity } from "react-native"
import React from "react"
import auth from "@react-native-firebase/auth";
import * as Haptics from "expo-haptics";

import { handleInstagramOauth } from "@/utils/api/oauth";
import { useGlobalContext } from "@/app/_layout";
import { retrieveInstagramProfile } from "@/utils/api/instagram";
import { Spinner } from "../progress";
import { Icon } from "@rneui/themed";
import { IgGathrPostData } from "@/utils/interfaces";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const InstagramSignIn: React.FC<{
  isLoading: boolean,
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>,
  setPostData: React.Dispatch<React.SetStateAction<IgGathrPostData[]>>,
}> = ({ isLoading, setIsLoading, setPostData }) => {

  const { setUser } = useGlobalContext();

  return (
    <View className="w-screen">
      <TouchableOpacity
        disabled={isLoading}
        onPress={() => {
          const handleAsync = async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            setIsLoading(true);
            const igOauthResponse = await handleInstagramOauth();
            if (igOauthResponse === null) { return; }
            const igProfileDetails = await retrieveInstagramProfile(igOauthResponse.access_token);
            if (igProfileDetails === null) { return; }
            setPostData([]);
            setUser((current) => ({
              ...current,
              igUserId: igProfileDetails.userId,
              igToken: igOauthResponse.access_token,
              igPictureUrl: igProfileDetails.profilePictureUrl,
              igUsername: igProfileDetails.username,
              igDisplayName: igProfileDetails.name,
            }));
          };
          handleAsync().then(() => {
            setIsLoading(false);
            auth().currentUser?.getIdTokenResult(true); // force token update for next app load
          });
        }}
        className="relative flex-row w-4/5 h-12 bg-appForeground rounded-md items-center mx-auto "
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
      </TouchableOpacity>
    </View>
  )
}

export default InstagramSignIn;