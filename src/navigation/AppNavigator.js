import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { navigationRef } from '../services/navigationService';

// Screens
import LoginScreen from '../views/auth/LoginScreen';
import SignupScreen from '../views/auth/SignupScreen';
import CompleteProfileScreen from '../views/auth/CompleteProfileScreen';
import ForgotPasswordScreen from '../views/auth/ForgotPasswordScreen';
import EditProfileScreen from '../views/shared/EditProfileScreen';
import ChatRoomScreen from '../views/shared/ChatRoomScreen';
import ProfileDetailsScreen from '../views/mentee/ProfileDetailsScreen';
import MenteeTabs from './MenteeTabs';
import MentorTabs from './MentorTabs';
import Redirector from '../views/auth/Redirector';

const Stack = createStackNavigator();

export default function AppNavigator() {
    return (
        <NavigationContainer ref={navigationRef}>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
                {/* Auth Screens */}
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="Signup" component={SignupScreen} />
                <Stack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
                <Stack.Screen name="Forgot" component={ForgotPasswordScreen} />

                {/* Shared Screens */}
                <Stack.Screen name="EditProfile" component={EditProfileScreen} />
                <Stack.Screen name="ChatRoom" component={ChatRoomScreen} getId={({ params }) => params?.chatId} />

                {/* Role-Based Tabs */}
                <Stack.Screen name="MenteeTabs" component={MenteeTabs} />
                <Stack.Screen name="MentorTabs" component={MentorTabs} />
                <Stack.Screen name="ProfileDetails" component={ProfileDetailsScreen} />

                {/* Redirector */}
                <Stack.Screen name="Redirector" component={Redirector} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}
