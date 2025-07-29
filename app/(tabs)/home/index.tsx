import HomeView from "@/components/homeView";
import { goToBasePost } from "@/utils/api/feed";
import { ProfileCache } from "@/utils/cache";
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
        router.dismissTo({ pathname: "home", params: { navigationAnimation: "none" }});
        router.push(`/checkin?formId=${params.formId}`);
      } else if (params.post) {
        router.dismissTo({ pathname: "home", params: { navigationAnimation: "none" }});
        goToBasePost(params.post as string, user.email);
      } else if (params.userId) {
        router.dismissTo({ pathname: "home", params: { navigationAnimation: "none" }});
        ProfileCache.getProfileById(params.userId as string).then((cacheItem) => {
          if (cacheItem === null) return;
          router.push({
            pathname: `/home/orgPage`,
            params: {
              filterType: "_org",
              filterKey: params.userId,
              shortName: cacheItem.shortName,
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