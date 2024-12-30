import { View, Button, Alert, FlatList, Text } from "react-native";
import React, { useState } from "react";
import { useGlobalContext } from "../_layout";
import auth from "@react-native-firebase/auth";

const Settings = () => {
  const { user } = useGlobalContext();
  const [events, setEvents] = useState([]);

  const signout = async () => {
    await auth().signOut();
  };

  const fetchCalendarEvents = async () => {
    if (!user?.azureAccessToken) {
      Alert.alert("Error", "No access token available.");
      return;
    }

    try {
      const response = await fetch("https://graph.microsoft.com/v1.0/me/events", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${user.azureAccessToken}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch events. Please try again later.");
      }

      const data = await response.json();
      setEvents(data.value || []);
    } catch (error) {
      Alert.alert("Error", error.message);
    }
  };

  const acceptFirstEventToday = async () => {
    if (!user?.azureAccessToken) {
      Alert.alert("Error", "No access token available.");
      return;
    }

    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0)).toISOString();
    const endOfDay = new Date(today.setHours(23, 59, 59, 999)).toISOString();

    const todaysEvents = events.filter(event => 
      event.start?.dateTime >= startOfDay && event.start?.dateTime <= endOfDay
    );

    if (todaysEvents.length === 0) {
      Alert.alert("No Events", "There are no events scheduled for today.");
      return;
    }

    const firstEvent = todaysEvents[0];

    try {
      const response = await fetch(`https://graph.microsoft.com/v1.0/me/events/${firstEvent.id}/accept`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.azureAccessToken}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Failed to accept the event. Please try again later.");
      }

      Alert.alert("Success", `Accepted the event: ${firstEvent.subject || "(No Subject)"}`);
    } catch (error) {
      Alert.alert("Error", error.message);
    }
  };

  return (
    <View className="flex-1 items-center justify-center bg-appBackground">
      <Button title="Create and Share Calendar" onPress={signout} />
      <Button title="Fetch Calendar Events" onPress={fetchCalendarEvents} />
      <Button title="Accept First Event Today" onPress={acceptFirstEventToday} />
      {events.length > 0 && (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Text className="p-2 border-b border-gray-200 text-appPrimary">
              {item.subject || "(No Subject)"} - {new Date(item.start.dateTime).toLocaleString()}
            </Text>
          )}
        />
      )}
    </View>
  );
};

export default Settings;
