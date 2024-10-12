import { View, Text, Button, Image } from "react-native"
import React, { useEffect, useRef, useState } from "react";
import { instagram } from "@/utils/constants";
import * as WebBrowser from "expo-web-browser";
import { handleInstagramOauth } from "@/utils/oauth";
import { useGlobalContext } from "../_layout";
import { styled } from "nativewind";

import { InstagramDetails } from "@/utils/interfaces";
import { SafeAreaView } from "react-native-safe-area-context";
import { BasicHeader } from "@/components/header";
import InstagramSignIn from "@/components/buttons/InstagramSignIn";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { Icons } from "@/utils/constants";
import { SvgProps } from "react-native-svg";
import { IgPostLoader } from "@/utils/api/instagram";

const StyledButton = styled(Button);
const LogoutIcon = Icons["logout"] as React.FC<SvgProps>

const Create = () => {

    // useEffect(() => {
    //     setUser({
    //         name: "temp",
    //         igToken: "IGQWRQd0xFYm9zd0NaYnRGVkk2QWp1cUFXWEREMmRybVcxbXZATN3lVN1E5VFBtNGpkOXROU2hSRzJLdnNzbTE4djF3V2xUUGc1TExOZA1dVNGFjWW9WVm90eWphQ1ptamFuM1BicG41bFJDZAwZDZD",
    //         igPictureUrl: "https://picsum.photos/400/400",
    //         igUsername: "some_user"

    //     })
    // }, []);

    const { setIsCreateOptionHidden, user, setUser } = useGlobalContext();
    const [isLoading, setIsLoading] = useState(false);

    const igPostLoader = useRef(new IgPostLoader(user.igUserId, user.igToken))

    const igPfpImageHeight = 60;

    return (
        <View className="flex-1 items-center justify-start bg-appBackground">
            {(user.igToken === null) ?
                <>
                    <BasicHeader headerName="Create Post" />
                    <View className="my-auto" />
                    <InstagramSignIn />
                    <View className="w-screen mt-4">
                        <Text className="text-xs italic w-4/5 mx-auto text-appSecondary">
                            Only student organizations with Instagram Business or Creator accounts can post to Gathr.
                        </Text>
                        <Text className="text-appSecondary text-xs w-4/5 mx-auto italic mt-1">
                            Don't represent a student organization?{" "}
                            <Text className="text-appForeground text-xs" onPress={() => {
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
                            <LogoutIcon className="text-appPrimary" />
                        </View>
                    </FixedSafeAreaView>
                    <Button title="test" onPress={() => {
                        
                    }} />
                </>
            }
        </View>
    )
}

export default Create;