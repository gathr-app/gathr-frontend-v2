import { useGlobalContext } from "@/app/_layout";
import AsyncStorage from "@react-native-async-storage/async-storage";
import auth from "@react-native-firebase/auth";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Alert, Animated, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import PagerView from "react-native-pager-view";
import * as Haptics from "expo-haptics";

import CreateTab from "@/components/createTabs/create";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { BasicHeader } from "@/components/header";
import { Spinner } from "@/components/progress";
import { unlinkOrganization } from "@/utils/api/instagram";
import { setUserFromAuthUser } from "@/utils/user";
import SemesterSummary from "@/components/createTabs/semesterSummary";
import { LICENSED_DOMAINS } from "@/utils/constants";
import { handleInstagramOauth } from "@/utils/api/oauth";
import { FileUploadManager, setLicensedOrgClaimsIfPresent } from "@/utils/api/org";
import { ProfileCache } from "@/utils/cache";
import ContextMenu from "react-native-context-menu-view";
import { getUniversityDomain, handleError } from "@/utils/helpers";
import { useIsFocused } from "@react-navigation/native";
import { useBottomSheetHelper } from "@/components/bottomSheet";
import { getFirestore } from "@react-native-firebase/firestore";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
const Create = () => {

  const router = useRouter();
  const pagerRef = useRef<PagerView | null>(null);
  const { setIsCreateOptionHidden, user, setUser } = useGlobalContext();
  const slideAnimationOffset = useRef(new Animated.Value(0)).current;
  const sliderOptions = useRef(["Create", "Stats"]).current;
  const { width } = useWindowDimensions();
  const isFocused = useIsFocused();
  const { showBottomSheetSelector, BottomSheetComponent } = useBottomSheetHelper();

  const [igLoginLoading, setIgLoginLoading] = useState(false);
  const [igLogoutLoading, setIgLogoutLoading] = useState(false);
  const [memberCount, setMemberCount] = useState<number | null>(null);

  const isLicensed = LICENSED_DOMAINS.includes(getUniversityDomain(user.email));
  const orgMenuOptions = isLicensed && user.igUserId && user.igToken ? [
    { title: "Disconnect Instagram" },
    { title: "Switch Organization" }
  ] : isLicensed ? [
    { title: "Switch Organization" },
  ] : [
    { title: "Disconnect Organization" }
  ];

  useEffect(() => {
    const runAsync = async () => {
      if (user.orgId === null) return;
      const profile = await ProfileCache.getProfileById(user.orgId, true);
      setMemberCount(profile?.memberCount ?? null);
      if (!profile) return;
      if (profile.tags.length === 0) {
        router.push("orgOnboarding"); // need to onboard org if profile not set up
      }
    };
    runAsync();
  }, [user.orgId]);
  useEffect(() => {
    if (isFocused) {
      FileUploadManager.terminateAllUploads();
    }
  }, [isFocused]);

  if (igLogoutLoading) {
    return (
      <>
        <BasicHeader headerName="Logging Out..." />
        <Spinner />
      </>
    );
  }

  if ((user.igUserId === null || user.igToken === null) && !isLicensed) { // if no ig details and not licensed, then force ig connection
    return (
      <>
        <BasicHeader headerName="Create Event" />
        <View className="my-auto" />
        <View className="w-screen">
          <TouchableOpacity
            disabled={igLoginLoading}
            onPress={() => {
              const handleAsync = async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                setIgLoginLoading(true);
                const igAuthRes = await handleInstagramOauth();
                const authUser = auth().currentUser;
                if (authUser === null || igAuthRes === null) return;
                await authUser.getIdTokenResult(true); // force token update to get claims
                await setUserFromAuthUser(authUser, setUser);
                setIgLoginLoading(false);
              };
              handleAsync();
            }}
            className="relative flex-row w-4/5 h-12 bg-appForeground rounded-md items-center mx-auto "
          >
            {igLoginLoading ?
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
                if (igLoginLoading) { return; }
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
    );
  }

  if (user.orgId === null) {
    throw new Error("Invariant violation: Org ID must be defined.");
  }
  
  return (
    <>
      <View pointerEvents={igLoginLoading ? "none" : "auto"} className="bg-appBackground flex-1">
        <FixedSafeAreaView className="z-10 bg-appBackground2" disableBottomSafeArea>
          <View className="flex-row items-center justify-center px-3 w-screen pb-3">
            {user.orgPictureUrl &&
              <Image className="rounded-full mr-4" source={{ uri: user.orgPictureUrl }} style={{width: 60, height: 60}} />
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
            {(user.igUserId && user.igToken || isLicensed) &&
              <ContextMenu dropdownMenuMode actions={orgMenuOptions} onPress={(e) => {
                const runAsync = async () => {   
                  const authUser = auth().currentUser;
                  if (authUser === null) { return; }                 
                  if (e.nativeEvent.name === "Disconnect Instagram" || e.nativeEvent.name === "Disconnect Organization") {
                    setIgLogoutLoading(true);
                    await unlinkOrganization(authUser); // removes auth token custom claims on server
                    await setUserFromAuthUser(authUser, setUser); // remove token from global user
                    setIgLogoutLoading(false);
                  } else if (e.nativeEvent.name === "Switch Organization") {
                    setIgLoginLoading(true);
                    const snapshot = await getFirestore().collection("licensedOrgOwnerMappings").where("email", "==", user.email).get();
                    if (snapshot.docs.length <= 1) {
                      Alert.alert(
                        "Cannot change organizations!",
                        "You do not have access to any other organizations on Gathr. Please contact your university if you feel this is an error.",
                        [{ text: "Got It", style: "cancel" }],
                        { cancelable: true }
                      );
                      return;
                    }
                    const yourOrgs = await Promise.all(snapshot.docs.map(async (doc) => {
                      const orgId = doc.data().orgId as string;
                      const profileCache = await ProfileCache.getProfileById(orgId);
                      if (profileCache === null) {
                        throw new Error("Could not find organization for given ID");
                      }
                      return { title: profileCache.fullName, orgId: orgId };
                    }));
                    const selectionResult = await showBottomSheetSelector({
                      items: yourOrgs,
                    });
                    if (selectionResult === null) return;
                    if (yourOrgs[selectionResult.idx]?.orgId === user.orgId) return;
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                    await setLicensedOrgClaimsIfPresent(snapshot.docs[selectionResult.idx].data().orgId);
                    await auth().currentUser?.getIdTokenResult(true);
                    await setUserFromAuthUser(authUser, setUser);
                  }
                };
                runAsync().catch((e) => { handleError(e); }).finally(() => { setIgLoginLoading(false); });
              }}>
                <TouchableOpacity className="pl-4 pr-1">
                  <MaterialIcons
                    color={colors.appPrimary}
                    name="more-vert"
                    size={25}
                  />
                </TouchableOpacity>
              </ContextMenu>
            }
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
          <CreateTab igLoginLoading={igLoginLoading} setIgLoginLoading={setIgLoginLoading} />
          <SemesterSummary />
        </PagerView>
      </View>
      <BottomSheetComponent />
    </>
  )
}

export default Create;