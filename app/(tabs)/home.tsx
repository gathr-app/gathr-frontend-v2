import { View, Text, TouchableOpacity, ScrollView, Image, Animated } from "react-native"
import React, { useCallback, useEffect, useState } from "react"
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { Icon, Card } from "@rneui/themed";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const Home = () => {

  const DATA = [
    {
      id: 1,
      postTitle: 'Planet of Nature',
      avatarURI:
        'https://images.unsplash.com/photo-1559526323-cb2f2fe2591b?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=crop&w=1050&q=80',
      imageURI:
        'https://images.unsplash.com/photo-1482822683622-00effad5052e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=crop&w=1050&q=80',
      randomText:
        'Lorem ips dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '
    },
    {
      id: 2,
      postTitle: 'Lampost',
      avatarURI:
        'https://images.unsplash.com/photo-1559526323-cb2f2fe2591b?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=crop&w=1050&q=80',
      imageURI:
        'https://images.unsplash.com/photo-1482822683622-00effad5052e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=crop&w=1050&q=80',
      randomText:
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '
    },
    {
      id: 3,
      postTitle: 'Lampost',
      avatarURI:
        'https://images.unsplash.com/photo-1559526323-cb2f2fe2591b?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=crop&w=1050&q=80',
      imageURI:
        'https://images.unsplash.com/photo-1482822683622-00effad5052e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=crop&w=1050&q=80',
      randomText:
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '
    },
    {
      id: 4,
      postTitle: 'Lampost',
      avatarURI:
        'https://images.unsplash.com/photo-1559526323-cb2f2fe2591b?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=crop&w=1050&q=80',
      imageURI:
        'https://images.unsplash.com/photo-1482822683622-00effad5052e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=crop&w=1050&q=80',
      randomText:
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '
    },
  ]

  const [visibleDescriptions, setVisibleDescriptions] = useState(
    DATA.map(() => false)
  );

  const [animations] = useState(
    DATA.map(() => ({
      height: new Animated.Value(30),
    }))
  );



  const handlePress = (index) => {
    const updatedVisibility = [...visibleDescriptions];
    updatedVisibility[index] = !updatedVisibility[index];
    setVisibleDescriptions(updatedVisibility)

    if (updatedVisibility[index]) {
      Animated.timing(animations[index].height, {
        toValue: updatedVisibility[index] ? 100 : 30,
        duration: 500,
        useNativeDriver: false,
      }).start();


    } else {
      Animated.timing(animations[index].height, {
        toValue: 30,
        duration: 500,
        useNativeDriver: false,
      }).start();
    }
  }

  return (
    <>
      <FixedSafeAreaView classes="z-10 bg-appBackground2" disableBottomSafeArea>
        <View className="flex-row items-center justify-center px-4 w-screen pb-3">
          <View className="flex-1 gap-1">
            <Text className="text-appPrimary font-bold text-2xl">Gathr</Text>
          </View>
          <TouchableOpacity className="pl-4 pr-1">
            <Icon
              color={colors.appPrimary}
              name="caret-down"
              size={25}
              type="font-awesome"
            />
          </TouchableOpacity>
        </View>
      </FixedSafeAreaView>

      <ScrollView>
        <View className="bg-appBackground">
          {DATA.map((u, i) => {
            return (
              <Card containerStyle={{ backgroundColor: colors.appBackground, borderColor: colors.appBackground }}>
                <View key={u.id}>
                  <View className="items-center">
                    <Image className="w-screen h-96" source={{ uri: u.imageURI }} />
                  </View>

                  <Animated.View className="flex-row items-center bg-appSecondary rounded-xl mt-4" style={{ height: animations[i].height, paddingHorizontal: 10 }}>
                    <TouchableOpacity>
                      <Icon
                        color={colors.appPrimary}
                        name="event"
                        size={30}
                        type="material"
                      />

                    </TouchableOpacity>

                    <View className="flex-1 flex-col">
                      <TouchableOpacity className="items-center" onPress={() => handlePress(i)}>
                        <Text className="text-appPrimary font-bold text-lg">{visibleDescriptions[i] ? "Show Less" : "Learn More"}</Text>
                      </TouchableOpacity>

                      {visibleDescriptions[i] &&
                        <Animated.View className="mt-2">
                          <Text className="text-appPrimary left-1 text-justify">{u.randomText}</Text>
                        </Animated.View>
                      }
                    </View>
                  </Animated.View>
                </View>
              </Card>
            )
          })}
        </View>
      </ScrollView>
    </>
  )
}

export default Home;