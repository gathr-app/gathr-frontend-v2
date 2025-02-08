import React from "react";
import { Tabs } from "expo-router";

import { TabIcon } from "@/components/tabs";
import { useGlobalContext } from "../_layout";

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

  const { isCreateOptionHidden } = useGlobalContext();

  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.appPrimary,
          tabBarInactiveTintColor: colors.appSecondary,
          tabBarShowLabel: false,
          tabBarStyle: {
            paddingTop: 6,
            backgroundColor: colors.appBackground2,
            borderTopWidth: 0,
            height: 85,
          },
          tabBarIconStyle: {
            width: "100%"
          },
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
                    iconStr={tab}
                    iconName={iconName}
                    color={color}
                    name={capitalizedTab}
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