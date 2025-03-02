import React, { useEffect } from "react";
import { Tabs, usePathname } from "expo-router";
import * as Haptics from "expo-haptics";

import { TabIcon } from "@/components/tabs";
import { useGlobalContext } from "../_layout";
import { requestAllPermissionsAskRedirectIfDeclined, showTutorialMessage } from "@/utils/helpers";
import { IgPostLoader } from "@/utils/api/instagram";
import { UpcomingEventPostLoader } from "@/utils/api/feed";
import { JoinedOrgLoader } from "@/utils/api/org";
import { InstagramProfileCache } from "@/utils/cache";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// [tab file name, tab icon name, tab display name]
const tabs = [
  ["home", "home", "home"],
  ["search", "search", "search"],
  ["create", "add", "create"],
  ["calendar", "calendar-month", "calendar"],
  ["settings", "settings", "settings"]
];

const TabLayout = () => {

  const { isCreateOptionHidden, setNavigationAnimation } = useGlobalContext();
  const pathname = usePathname();

  const pathLoadHelperAlerts = () => {
    if (pathname.includes("/home")) {
      showTutorialMessage("firstHomeLoad", "You can browse upcoming events on this page. Use the Calendar Button on each event to receive updates about it!", "Welcome to Gathr!");
    }
  };

  useEffect(() => {
    setTimeout(() => {
      setNavigationAnimation("default");
    }, 300); // need small delay before resetting fade transition
    requestAllPermissionsAskRedirectIfDeclined().then(() => {
      pathLoadHelperAlerts();
    });
    return () => {
      IgPostLoader.resetPosts();
      UpcomingEventPostLoader.reset();
      JoinedOrgLoader.reset();
      InstagramProfileCache.clear(); // need to reset this as it contains properties of whether member or not
    };
  }, []);

  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.appPrimary,
          tabBarInactiveTintColor: colors.appSecondary,
          tabBarShowLabel: false,
          tabBarStyle: {
            paddingTop: 5,
            backgroundColor: colors.appBackground2,
            borderTopWidth: 0,
            height: 80,
          },
          tabBarIconStyle: {
            width: "100%"
          },
        }}
        screenListeners={{
          tabPress: () => {
            Haptics.selectionAsync();
            pathLoadHelperAlerts();
          }
        }}
      >
        {tabs.map(([tab, iconName, tabName], idx) => {
          const capitalizedTab = tabName.charAt(0).toUpperCase() + tabName.slice(1);
          return (
            <Tabs.Screen
              key={idx}
              name={tab}
              options={{
                headerShown: false,
                title: capitalizedTab,
                href: tab === "create" && isCreateOptionHidden ? null : undefined,
                tabBarIcon: ({ color }) => (
                  <TabIcon
                    iconName={iconName}
                    color={color}
                  />
                ),
              }}
            />
          )
        })}
      </Tabs>
    </>
  );
};

export default TabLayout;