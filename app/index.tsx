import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
// 1. Import useRouter instead of Link
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Animatable from 'react-native-animatable';

const AnimatedLogo = Animatable.createAnimatableComponent(Text);

export default function WelcomeScreen() {
  // 2. Initialize the router
  const router = useRouter();

  return (
    <LinearGradient
      colors={['#F9FAFB', '#E8F5E9']}
      style={styles.container}
    >
      <AnimatedLogo
        animation="pulse"
        easing="ease-in-out"
        iterationCount="infinite"
        style={styles.logo}
      >
        🌸
      </AnimatedLogo>

      <Animatable.View 
        animation="fadeInUp" 
        duration={800} 
        delay={200}
        style={styles.contentContainer}
      >
        <Text style={styles.subtitle}>
          Your space to grow healthy — together.
        </Text>

        <View style={styles.buttonWrapper}>
          {/* 3. Remove Link and use onPress */}
          <TouchableOpacity 
            style={styles.getStartedButton}
            onPress={() => router.push("./auth/create-account")}
          >
            <Text style={styles.getStartedButtonText}>Get Started</Text>
          </TouchableOpacity>

          {/* 4. Remove Link and use onPress */}
          <TouchableOpacity 
            style={styles.loginButton}
            onPress={() => router.push("./auth/login")}
          >
            <Text style={styles.loginButtonText}>Already have an account? Log in</Text>
          </TouchableOpacity>
        </View>
      </Animatable.View>

    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    fontSize: 80,
    marginBottom: 20,
  },
  contentContainer: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  subtitle: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 18,
    color: '#4CAF50',
    textAlign: 'center',
    marginBottom: 50,
    lineHeight: 26,
  },
  buttonWrapper: {
    width: '100%',
  },
  getStartedButton: {
    backgroundColor: '#6BCB77',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  getStartedButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
  },
  loginButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  loginButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontFamily: 'Poppins_500Medium',
  },
});