import { useGlobalContext } from "@/app/_layout";
import AsyncStorage from "@react-native-async-storage/async-storage";
import auth from "@react-native-firebase/auth";
import { Icon } from "@rneui/themed";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { Animated, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import PagerView from "react-native-pager-view";

import InstagramSignIn from "@/components/buttons/InstagramSignIn";
import CreateTab from "@/components/createTabs/create";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { BasicHeader } from "@/components/header";
import { Spinner } from "@/components/progress";
import { unlinkInstagram } from "@/utils/api/instagram";
import { IgGathrPostData } from "@/utils/interfaces";
import { setUserFromAuthUser } from "@/utils/user";
import SemesterSummary from "@/components/createTabs/semesterSummary";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
const Create = () => {

  const router = useRouter();
  const pagerRef = useRef<PagerView | null>(null);
  const { setIsCreateOptionHidden, user, setUser } = useGlobalContext();
  const slideAnimationOffset = useRef(new Animated.Value(0)).current;
  const sliderOptions = useRef(["Create", "Stats"]).current;
  const { width } = useWindowDimensions();

  const [postData, setPostData] = useState<IgGathrPostData[]>([]);
  const [igLogoutLoading, setIgLogoutLoading] = useState(false); // show spinner on logout
  const [isIgLoginLoading, setIsIgLoginLoading] = useState(false); // on IG auth, spinner on button
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [isReadyFromIgAuth, setIsReadyFromIgAuth] = useState(false);

  return (
    <View className="bg-appBackground flex-1">
      {igLogoutLoading ?
        <>
          <BasicHeader headerName="Create Post" />
          <Spinner />
        </> : (user.igToken === null || user.igUserId === null) ?
        <>
          <BasicHeader headerName="Create Post" />
          <View className="my-auto" />
          <InstagramSignIn isLoading={isIgLoginLoading} setIsLoading={setIsIgLoginLoading} onBeforeSetUserState={() => {
            setPostData([]);
            setIsReadyFromIgAuth(true);
          }} />
          <View className="w-screen mt-4">
            <Text className="text-xs italic w-4/5 mx-auto text-appSecondary">
              Only student organizations with Instagram Business or Creator accounts can post to Gathr.
            </Text>
            <Text className="text-appSecondary text-xs w-4/5 mx-auto italic mt-1">
              Don't represent a student organization?{" "}
              <Text className="text-appForeground text-xs" onPress={() => {
                if (isIgLoginLoading) { return; }
                setIsCreateOptionHidden(true);
                AsyncStorage.setItem("pref_isCreateOptionHidden", "true");
                router.replace("home");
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
                {memberCount !== null &&
                  <Text
                    className="text-appForeground italic"
                    onPress={() => {
                      router.push("viewMemberList");
                    }}
                  >{`${memberCount} member${memberCount === 1 ? "" : "s"}`}</Text>
                }
              </View>
              <TouchableOpacity
                className="pl-4 pr-1"
                onPress={() => {
                  const runAsync = async () => {                    
                    const authUser = auth().currentUser;
                    if (authUser === null) { return; }
                    setIgLogoutLoading(true);
                    await unlinkInstagram(authUser); // removes auth token custom claims on server
                    await setUserFromAuthUser(authUser, setUser); // remove token from global user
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
          </FixedSafeAreaView>{/* Didn't realize FlatList had columns prop lol, so columns implemented manually */}
          {/* <View className="flex-row relative bg-appBackground2/80">
            <Animated.View
              className="bg-appForeground absolute h-1 bottom-0"
              style={{
                width: width / 2,
                left: Animated.multiply(slideAnimationOffset, width / 2)
              }}
            />
            {sliderOptions.map((heading, idx) =>r
              <TouchableOpacity key={idx} onPress={() => {
                pagerRef.current?.setPage(idx);
              }} className="items-center justify-center h-10 py-1 flex-1">
                <Text className="text-appPrimary">{heading}</Text>
              </TouchableOpacity>
            )}
          </View>
          <PagerView ref={pagerRef} style={{width: "100%", height: "100%"}}
            initialPage={0}
            collapsable={false}
            overdrag
            onPageScroll={(e) => {
              slideAnimationOffset.setValue(e.nativeEvent.position + e.nativeEvent.offset);
            }}
          >
            <CreateTab postData={postData} setPostData={setPostData} setMemberCount={setMemberCount} isReadyFromIgAuth={isReadyFromIgAuth} />
            <SemesterSummary />
          </PagerView> */}
          <CreateTab postData={postData} setPostData={setPostData} setMemberCount={setMemberCount} isReadyFromIgAuth={isReadyFromIgAuth} />
        </>
      }
    </View>
  )
}

export default Create;