import HomeView from "@/components/homeView";
import { goToBasePost } from "@/utils/api/feed";
import { InstagramProfileCache } from "@/utils/cache";
import { backgroundToActiveOrUnknown } from "@/utils/helpers";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import * as WebBrowser from "expo-web-browser";
import { useGlobalContext } from "@/app/_layout";
import { useIsFocused } from "@react-navigation/native";

const Home = () => {
  
  const params = useLocalSearchParams();
  const { appStates, user } = useGlobalContext();
  const isFocused = useIsFocused();

  useEffect(() => { // deep link handling
    if (backgroundToActiveOrUnknown(appStates)) {
      if (params.formId) {
        router.dismissTo("home");
        setTimeout(() => {
          WebBrowser.openBrowserAsync(`https://docs.google.com/forms/d/${params.formId}/viewform?entry.0=${user.name}&entry.1=${user.email}`);
        }, 300); // when dismissing from modal, a slight wait is needed for some reason
      } else if (params.post) {
        router.dismissTo("home");
        goToBasePost(params.post as string, user.email);
      } else if (params.userId) {
        router.dismissTo("home");
        InstagramProfileCache.getProfileById(params.userId as string).then((cacheItem) => {
          if (cacheItem === null) return;
          router.push({
            pathname: `/home/orgPage`,
            params: {
              filterType: "_org",
              filterKey: params.userId,
              username: cacheItem.username,
              description: cacheItem.bio,
              pfpUrl: encodeURI(cacheItem.profilePicUrl),
              memberCount: cacheItem.memberCount,
            }
          });
        })
      }
    };
  }, [appStates]);
  return <HomeView />
};
export default Home;