import { useGlobalContext } from "@/app/_layout";
import AsyncStorage from "@react-native-async-storage/async-storage";
import auth from "@react-native-firebase/auth";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import PagerView from "react-native-pager-view";
import * as Haptics from "expo-haptics";

import InstagramSignIn from "@/components/buttons/InstagramSignIn";
import CreateTab from "@/components/createTabs/create";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { BasicHeader } from "@/components/header";
import { Spinner } from "@/components/progress";
import { IgPostLoader, unlinkInstagram } from "@/utils/api/instagram";
import { IgGathrPostData } from "@/utils/interfaces";
import { setUserFromAuthUser } from "@/utils/user";
import SemesterSummary from "@/components/createTabs/semesterSummary";
import { getFunctions } from "@react-native-firebase/functions";
import { handleError } from "@/utils/helpers";
import { LICENSED_DOMAINS } from "@/utils/constants";
import { handleInstagramOauth } from "@/utils/api/oauth";
import { FormResponseHandler } from "@/utils/api/org";
import { MemberListCache, ProfileCache } from "@/utils/cache";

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
  const [nonLicensedLoadingState, setNonLicensedLoadingState] = useState<{ igLoginLoading: boolean, igLogoutLoading: boolean }>({ igLoginLoading: false, igLogoutLoading: false });
  const [memberCount, setMemberCount] = useState<number | null>(null);

  const isLicensed = useMemo(() => LICENSED_DOMAINS.includes(user.email), [user]);

  useEffect(() => {
    const runAsync = async () => {
      if (user.orgId === null) return;
      FormResponseHandler.setCredentials(user.orgId);
      MemberListCache.setCredentials(user.orgId); // set credentials this class is used later down the navigation stack
      const profile = await ProfileCache.getProfileById(user.orgId, true);
      setMemberCount(profile?.memberCount ?? null);
      if (!profile) return;
      if (profile.tags.length === 0) {
        router.push("orgOnboarding"); // need to onboard org if profile not set up
      }
    };
    runAsync();
  }, [user.orgId]);

  if ((user.igUserId === null || user.igToken === null) && !isLicensed) {
    if (nonLicensedLoadingState.igLogoutLoading) {
      return (
        <>
          <BasicHeader headerName="Create Post" />
          <Spinner />
        </>
      );
    } else {
      return (
        <>
          <BasicHeader headerName="Create Post" />
          <View className="my-auto" />
          <View className="w-screen">
            <TouchableOpacity
              disabled={nonLicensedLoadingState.igLoginLoading}
              onPress={() => {
                const handleAsync = async () => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                  setNonLicensedLoadingState((curr) => ({...curr, igLoginLoading: true}));
                  await handleInstagramOauth();
                  const authUser = auth().currentUser;
                  if (authUser === null) return;
                  await authUser.getIdTokenResult(true); // force token update to get claims
                  await setUserFromAuthUser(authUser, setUser);
                  setNonLicensedLoadingState((curr) => ({...curr, igLoginLoading: false}));
                };
                handleAsync();
              }}
              className="relative flex-row w-4/5 h-12 bg-appForeground rounded-md items-center mx-auto "
            >
              {nonLicensedLoadingState.igLoginLoading ?
                <>
                  <Text className="text-appPrimary mx-auto italic">Signing you in... Hang tight!</Text>
                  <Spinner />
                </> :
                <>
                  <View style={{position: "absolute", left: 15}}>
                    <Image style={{width: 25, height: 25}} source={require("@/assets/instagram.png")} />
                  </View>
                  <Text className="text-appPrimary mx-auto">Connect Instagram</Text>
                </>
              }
            </TouchableOpacity>
          </View>
          <View className="w-screen mt-4">
            <Text className="text-xs italic w-4/5 mx-auto text-appSecondary">
              {isLicensed ? "Connect your organization's Instagram Business or Creator account to make posting to Gathr even more effortless!" : "Only student organizations with Instagram Business or Creator accounts can post to Gathr."}
            </Text>
            {!isLicensed &&
              <Text className="text-appSecondary text-xs w-4/5 mx-auto italic mt-1">
                Don't represent a student organization?{" "}
                <Text className="text-appForeground text-xs" onPress={() => {
                  if (nonLicensedLoadingState.igLoginLoading) { return; }
                  setIsCreateOptionHidden(true);
                  AsyncStorage.setItem("pref_isCreateOptionHidden", "true");
                  router.replace("home");
                }}>
                  Hide this tab.{" "}
                </Text>
                You can undo this in Settings.
              </Text>
            }
          </View>
          <View className="my-auto" />
        </>
      )
    }
  }

  if (user.orgId === null) {
    throw new Error("Invariant violation: Org ID must be defined.");
  }
  
  return (
    <View className="bg-appBackground flex-1">
      <FixedSafeAreaView className="z-10 bg-appBackground2" disableBottomSafeArea>
        <View className="flex-row items-center justify-center px-3 w-screen pb-3">
          {user.pictureUrl &&
            <Image className="rounded-full mr-4" source={{ uri: user.pictureUrl }} style={{width: 60, height: 60}} />
          }
          <View className="flex-1 gap-1">
            <Text className="text-appPrimary font-semibold">{user.orgShortName}</Text>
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
                setNonLicensedLoadingState((curr) => ({...curr, igLogoutLoading: true}));
                await unlinkInstagram(authUser); // removes auth token custom claims on server
                await setUserFromAuthUser(authUser, setUser); // remove token from global user
                setNonLicensedLoadingState((curr) => ({...curr, igLogoutLoading: false}));
              };
              runAsync();
            }}
          >
            <MaterialIcons
              color={colors.appPrimary}
              name="logout"
              size={25}
            />
          </TouchableOpacity>
        </View>
      </FixedSafeAreaView>
      <View className="flex-row relative bg-appBackground2/60">
        <Animated.View
          className="bg-appForeground absolute h-1 bottom-0"
          style={{
            width: width / 2,
            left: Animated.multiply(slideAnimationOffset, width / 2)
          }}
        />
        {sliderOptions.map((heading, idx) =>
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
        <CreateTab />
        <SemesterSummary />
      </PagerView>
    </View>
  )
}

export default Create;