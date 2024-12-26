import { View, Text, Pressable, useWindowDimensions, TouchableOpacity } from "react-native"
import React, { useEffect, useMemo, useState } from "react";
import { useGlobalContext } from "@/app/_layout";
import { Image } from "expo-image";
import auth from "@react-native-firebase/auth";
import { useIsFocused } from "@react-navigation/native";

import { IgGathrPostData } from "@/utils/interfaces";
import { BasicHeader } from "@/components/header";
import InstagramSignIn from "@/components/buttons/InstagramSignIn";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { IgPostLoader, unlinkInstagram } from "@/utils/api/instagram";
import { Spinner } from "@/components/progress";
import InstagramPost from "@/components/instagram";
import { setUserFromAuthUser } from "@/utils/user";
import { Icon } from "@rneui/themed";
import { showAlert } from "@/utils/helpers";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const igPostLoader = new IgPostLoader();

const Create = () => {

  const { width } = useWindowDimensions();
  const imgSize = useMemo(() => Math.floor((width - 35) / 3), [width]);
  const isFocused = useIsFocused();

  const { setIsCreateOptionHidden, user, setUser, tempData } = useGlobalContext();

  const [postData, setPostData] = useState<IgGathrPostData[]>([]);
  const [igLogoutLoading, setIgLogoutLoading] = useState(false);
  const [isIgFetchLoading, setIsIgFetchLoading] = useState(true);
  const [isLoadMorePressed, setIsLoadMorePressed] = useState(false);
  const [isIgLoginLoading, setIsIgLoginLoading] = useState(false);

  const loadIgPosts = () => {
    if (igPostLoader.isLoading || igPostLoader.noMoreLeft) { return; }
    setIsIgFetchLoading(true);
    igPostLoader.getPosts().then(() => {
      setPostData(igPostLoader.postData);
      setIsIgFetchLoading(false);
    });
  }

  useEffect(() => {
    if (user.igUserId === null || user.igToken === null) { return; }
    igPostLoader.setCredentials(user.igUserId, user.igToken);
    loadIgPosts();
  }, [user.igUserId]);
  useEffect(() => {
    if (tempData.writePostFlag) {
      setPostData(igPostLoader.postData);
      let message;
      if (tempData.writePostFlag === "delete") {
        message = "Event successfully canceled";
      } else if (tempData.writePostFlag === "create") {
        message = "Event successfully created";
      } else {
        message = "Event successfully updated";
      }
      showAlert(message, "success");
      delete tempData.writePostFlag;
    }
  }, [isFocused]);
  useEffect(() => {
    tempData.igPostLoader = igPostLoader;
    return () => {
      delete tempData.igPostLoader;
    };
  });

  return (
    <View className="flex-1 bg-appBackground">
      {igLogoutLoading ?
        <>
          <BasicHeader headerName="Create Post" />
          <Spinner />
        </> : (user.igToken === null || user.igUserId === null) ?
        <>
          <BasicHeader headerName="Create Post" />
          <View className="my-auto" />
          <InstagramSignIn isLoading={isIgLoginLoading} setIsLoading={setIsIgLoginLoading} />
          <View className="w-screen mt-4">
            <Text className="text-xs italic w-4/5 mx-auto text-appSecondary">
              Only student organizations with Instagram Business or Creator accounts can post to Gathr.
            </Text>
            <Text className="text-appSecondary text-xs w-4/5 mx-auto italic mt-1">
              Don't represent a student organization?{" "}
              <Text className="text-appForeground text-xs" onPress={() => {
                if (isIgLoginLoading) { return; }
                setIsCreateOptionHidden(true);
              }}>
                Hide this tab.{" "}
              </Text>
              You can undo this in Settings.
            </Text>
          </View>
          <View className="my-auto" />
        </> :
        <>
          <FixedSafeAreaView className="z-10 bg-appBackground2" disableBottomSafeArea>
            <View className="flex-row items-center justify-center px-3 w-screen pb-3">
              {user.igPictureUrl &&
                <Image className="rounded-full mr-4" source={{ uri: user.igPictureUrl }} style={{width: 60, height: 60}} />
              }
              <View className="flex-1 gap-1">
                <Text className="text-appPrimary font-semibold">{user.igUsername}</Text>
                <Text className="text-appSecondary font-light">0 upcoming events</Text>
              </View>
              <TouchableOpacity
                className="pl-4 pr-1"
                onPress={() => {
                  const runAsync = async () => {                    
                    const authUser = auth().currentUser;
                    if (authUser === null) { return; }
                    setIgLogoutLoading(true);
                    await unlinkInstagram(authUser);
                    await setUserFromAuthUser(authUser, setUser);
                    setIgLogoutLoading(false);
                  };
                  runAsync();
                }}
              >
                <Icon
                  color={colors.appPrimary}
                  name="logout"
                  size={25}
                  type="material"
                />
              </TouchableOpacity>
            </View>
          </FixedSafeAreaView>
          <View className="flex-row flex-wrap py-1 px-2 justify-between">
            {
              postData.map((post, idx) => <InstagramPost key={idx} post={post} imgSize={imgSize} />)
            }
            {postData.length % 3 === 1 &&
              <>
                <View style={{ width: imgSize }} />
                <View style={{ width: imgSize }} />
              </>
            }
            {postData.length % 3 === 2 &&
              <>
                <View style={{ width: imgSize }} />
              </>
            }
          </View>
          {isIgFetchLoading &&
            <Spinner className="mx-auto mt-4" />
          }
          {!isIgFetchLoading && !igPostLoader.noMoreLeft &&
            <View className="px-2">
              <Pressable
                onPressIn={() => { setIsLoadMorePressed(true); }}
                onPressOut={() => { setIsLoadMorePressed(false); }}
                onPress={() => { loadIgPosts(); }}
                className={`w-full h-10 bg-appForeground rounded-md items-center mx-auto ${isLoadMorePressed ? "opacity-70" : ""}`}
              >
                <Text className="text-appPrimary m-auto">Load More</Text>
              </Pressable>
            </View>
          }
        </>
      }
    </View>
  )
}

export default Create;