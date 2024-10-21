import { View, Text, Pressable, Image, useWindowDimensions, TouchableOpacity } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react";
import { instagram } from "@/utils/constants";
import * as WebBrowser from "expo-web-browser";
import { handleInstagramOauth } from "@/utils/api/oauth";
import { useGlobalContext } from "@/app/_layout";
import { styled } from "nativewind";
import auth from "@react-native-firebase/auth";

import { GathrPostData, IgGathrPostData, IgPostData, InstagramDetails } from "@/utils/interfaces";
import { SafeAreaView } from "react-native-safe-area-context";
import { BasicHeader } from "@/components/header";
import InstagramSignIn from "@/components/buttons/InstagramSignIn";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { Icons } from "@/utils/constants";
import { SvgProps } from "react-native-svg";
import { IgPostLoader, unlinkInstagram } from "@/utils/api/instagram";
import { Spinner } from "@/components/progress";
import InstagramPost from "@/components/instagram";
import { setUserFromAuthUser } from "@/utils/user";

const StyledButton = styled(Pressable);
const LogoutIcon = Icons["logout"] as React.FC<SvgProps>;
const igPfpImageHeight = 60;
const igPostLoader = new IgPostLoader();

const Create = () => {

  const { width } = useWindowDimensions();
  const imgSize = useMemo(() => Math.floor((width - 35) / 3), [width]);

  const { setIsCreateOptionHidden, user, setUser } = useGlobalContext();

  const [postData, setPostData] = useState<IgGathrPostData[]>([]);
  const [igLogoutLoading, setIgLogoutLoading] = useState(false);
  const [isIgFetchLoading, setIsIgFetchLoading] = useState(true);
  const [isLoadMorePressed, setIsLoadMorePressed] = useState(false);
  const [isIgLoginLoading, setIsIgLoginLoading] = useState(false);

  const loadIgPosts = () => {
    if (igPostLoader.isLoading) { return; }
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
          <FixedSafeAreaView classes="z-10 bg-appBackground2" disableBottomSafeArea>
            <View className="flex-row items-center justify-center px-4 w-screen pb-3">
              {user.igPictureUrl &&
                <Image className="rounded-full mr-4" source={{ uri: user.igPictureUrl }} height={igPfpImageHeight} width={igPfpImageHeight} />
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
                <LogoutIcon className="text-appPrimary" />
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
            <Spinner styles="mx-auto mt-4" />
          }
          {!isIgFetchLoading && !igPostLoader.noMoreLeft &&
            <View className="px-2">
              <StyledButton
                onPressIn={() => { setIsLoadMorePressed(true); }}
                onPressOut={() => { setIsLoadMorePressed(false); }}
                onPress={() => { loadIgPosts(); }}
                className={`w-full h-10 bg-appForeground rounded-md items-center mx-auto ${isLoadMorePressed ? "opacity-70" : ""}`}
              >
                <Text className="text-appPrimary m-auto">Load More</Text>
              </StyledButton>
            </View>
          }


          {/* <Button title={JSON.stringify(postData)} onPress={() => {
                      igPostLoader.getPosts().then(() => {
                          setPostData(igPostLoader.postData);
                      });
                  }} /> */}
        </>
      }
    </View>
  )
}

export default Create;