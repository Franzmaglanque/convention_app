import { useToast } from '@/components/ToastProvider';
import { useLogin } from '@/hooks/useAuth';
import { useAuthStore } from '@/stores/auth.store';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Puregold Holiday Theme Colors
const COLORS = {
  pineGreen: '#1E5631',       // Puregold dark forest pine green
  deepPine: '#144023',
  lightPine: '#EBF5EE',
  pineBorder: '#A3D9B5',
  holidayGold: '#D97706',     // Warm festive gold
  brightGold: '#F59E0B',
  goldLight: '#FEF3C7',
  goldBorder: '#FDE68A',
  berryRed: '#DC2626',        // Subtle festive berry red
  berryLight: '#FEF2F2',
  background: '#F8FAFC',      // Crisp snowy slate background
  cardBg: '#FFFFFF',
  textDark: '#0F172A',        // Dark slate for headings
  textBody: '#1E293B',
  textMuted: '#475569',
  textLight: '#94A3B8',
  white: '#FFFFFF',
  border: '#E2E8F0',
};

export default function LoginScreen() {
  const { sessionMessage, clearSessionMessage } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);

  // Clear the message after showing it
  useEffect(() => {
    if (sessionMessage) {
      showError(sessionMessage);
      clearSessionMessage();
    }
  }, [sessionMessage]);

  const { showSuccess, showError } = useToast();
  const [loginForm, setLoginForm] = useState({
    username: '',
    password: ''
  });

  const loginMutation = useLogin();

  const handleLogin = () => {
    // Basic validation
    if (!loginForm.username || !loginForm.password) {
      showError('Please enter both username and password.');
      return;
    }

    loginMutation.mutate(
      { username: loginForm.username, password: loginForm.password },
      {
        onSuccess: (responseData) => {
          showSuccess('Welcome to the Convention!');
        },
        onError: (error:any) => {
          console.log('Login failed:', error);
          // showError('Login failed. Please check your credentials.');
          showError(error?.response?.data?.message || 'Login failed. Please check your credentials.');
        }
      }
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView 
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Header & Logo Section */}
            <View style={styles.headerContainer}>
              {/* Festive Logo with Pine & Gold */}
              <View style={styles.logoPlaceholder}>
                <Ionicons name="gift-outline" size={40} color="#FDE047" />
                <View style={styles.logoBadge}>
                  <Ionicons name="sparkles" size={12} color={COLORS.holidayGold} />
                </View>
              </View>

              {/* Holiday Greeting Pill */}
              <View style={styles.holidayBadge}>
                <Ionicons name="sparkles" size={12} color={COLORS.holidayGold} />
                <Text style={styles.holidayBadgeText}>Maligayang Pasko!</Text>
              </View>

              <Text style={styles.title}>Aling Puring</Text>
              <Text style={styles.subtitle}>Christmas Convention 2026</Text>
            </View>

            {/* Login Card */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Sign In</Text>
                <View style={styles.festiveTag}>
                  <Ionicons name="snow-outline" size={13} color={COLORS.pineGreen} />
                  <Text style={styles.festiveTagText}>Holiday POS</Text>
                </View>
              </View>

              {/* Username Input */}
              <View style={styles.inputWrapper}>
                <Ionicons name="person-outline" size={20} color={COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Username"
                  placeholderTextColor={COLORS.textLight}
                  value={loginForm.username}
                  onChangeText={(text) => setLoginForm({...loginForm, username: text})}
                  autoCapitalize="none"
                  autoComplete="off"
                  textContentType="none"
                  importantForAutofill="no"
                />
              </View>

              {/* Password Input */}
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={20} color={COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  placeholderTextColor={COLORS.textLight}
                  value={loginForm.password}
                  onChangeText={(text) => setLoginForm({...loginForm, password: text})}
                  secureTextEntry={!showPassword}
                  autoComplete="off"
                  textContentType="none"
                  importantForAutofill="no"
                />
                <Pressable 
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons 
                    name={showPassword ? "eye-off-outline" : "eye-outline"} 
                    size={20} 
                    color={COLORS.textMuted} 
                  />
                </Pressable>
              </View>

              {/* Login Button */}
              <Pressable
                style={({ pressed }) => [
                  styles.button,
                  pressed && { opacity: 0.85 },
                  loginMutation.isPending && { backgroundColor: COLORS.pineBorder }
                ]}
                onPress={handleLogin}
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <View style={styles.buttonContent}>
                    <Ionicons name="log-in-outline" size={20} color={COLORS.white} />
                    <Text style={styles.buttonText}>Log In</Text>
                  </View>
                )}
              </Pressable>          
            </View>

            {/* Festive Footer */}
            <View style={styles.footerContainer}>
              <Text style={styles.footerText}>Puregold Price Club • Christmas Edition 🎄</Text>
              <Text style={styles.footerSubtext}>Wishing you a prosperous convention!</Text>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    paddingBottom: 40,
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoPlaceholder: {
    width: 80,
    height: 80,
    backgroundColor: COLORS.pineGreen,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 2,
    borderColor: COLORS.goldBorder,
    shadowColor: COLORS.pineGreen,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
    position: 'relative',
  },
  logoBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.goldLight,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    borderRadius: 10,
    padding: 3,
  },
  holidayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.goldLight,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
    marginBottom: 8,
  },
  holidayBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.pineGreen,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.holidayGold,
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textDark,
  },
  festiveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.lightPine,
    borderWidth: 1,
    borderColor: COLORS.pineBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  festiveTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.pineGreen,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    marginBottom: 16,
    height: 56,
  },
  inputIcon: {
    paddingHorizontal: 16,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: COLORS.textDark,
    height: '100%',
  },
  eyeIcon: {
    paddingHorizontal: 16,
    height: '100%',
    justifyContent: 'center',
  },
  button: {
    backgroundColor: COLORS.pineGreen,
    height: 54,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    shadowColor: COLORS.pineGreen,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
  footerContainer: {
    marginTop: 28,
    alignItems: 'center',
    gap: 4,
  },
  footerText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  footerSubtext: {
    fontSize: 12,
    color: COLORS.textLight,
  },
});