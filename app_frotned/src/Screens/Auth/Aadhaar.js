import { StyleSheet, View, Modal, TouchableOpacity, ActivityIndicator, SafeAreaView } from 'react-native';
import CommanView from '../../Component/CommanView';
import Header from '../../Component/Header';
import { Font } from '../../Constants/Font';
import { ImageConstant } from '../../Constants/ImageConstant';
import { useState, useRef } from 'react';
import Typography from '../../Component/UI/Typography';
import Button from '../../Component/Button';
import { POST_WITH_TOKEN } from '../../Backend/Backend';
import {
  AADHAR_DIGILOCKER_INIT,
  AADHAR_DIGILOCKER_VERIFY,
  DELETE_ACCOUNT,
} from '../../Backend/api_routes';
import SimpleToast from 'react-native-simple-toast';
import LocalizedStrings from '../../Constants/localization';
import { useDispatch } from 'react-redux';
import { isAuth, userDetails } from '../../Redux/action';
import { WebView } from 'react-native-webview';

const Aadhaar = ({ navigation }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [digiLockerUrl, setDigiLockerUrl] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const verifyTriggeredRef = useRef(false);
  const Dispatch = useDispatch();

  const startDigiLocker = () => {
    if (isLoading || verifying) return;
    setErrorMsg('');
    setIsLoading(true);
    verifyTriggeredRef.current = false;

    POST_WITH_TOKEN(
      AADHAR_DIGILOCKER_INIT,
      {},
      success => {
        setIsLoading(false);
        const authUrl = success?.authorization_url || success?.data?.authorization_url;
        const sessId = success?.session_id || success?.data?.session_id;
        if (authUrl && sessId) {
          setSessionId(sessId);
          setDigiLockerUrl(authUrl);
        } else {
          const msg = success?.message || 'Could not start DigiLocker session';
          setErrorMsg(msg);
          SimpleToast.show(msg, SimpleToast.LONG);
        }
      },
      error => {
        setIsLoading(false);
        const msg =
          error?.data?.message ||
          error?.message ||
          'Failed to connect to DigiLocker. Please try again.';
        setErrorMsg(msg);
        SimpleToast.show(msg, SimpleToast.LONG);
      },
      () => {
        setIsLoading(false);
        SimpleToast.show('Network Error. Please try again.', SimpleToast.SHORT);
      },
    );
  };

  const completeDigiLockerVerification = (activeSessionId) => {
    const targetSession = activeSessionId || sessionId;
    if (!targetSession || verifying) return;

    setDigiLockerUrl(null);
    setVerifying(true);
    setErrorMsg('');

    POST_WITH_TOKEN(
      AADHAR_DIGILOCKER_VERIFY,
      { session_id: targetSession },
      success => {
        setVerifying(false);
        if (success?.status === false || success?.success === false) {
          const msg = success?.message || 'DigiLocker verification failed. Please try again.';
          setErrorMsg(msg);
          SimpleToast.show(msg, SimpleToast.LONG);
          return;
        }
        const verifiedUser = success?.user || success?.data?.user || success?.data;
        if (verifiedUser && typeof verifiedUser === 'object') {
          Dispatch(userDetails(verifiedUser));
        }
        SimpleToast.show(
          success?.message || 'Aadhaar verified successfully via DigiLocker',
          SimpleToast.LONG,
        );
        navigation?.navigate('StepFirst');
      },
      error => {
        setVerifying(false);
        const msg =
          error?.data?.message ||
          error?.message ||
          'DigiLocker verification incomplete. Please try again.';
        setErrorMsg(msg);
        SimpleToast.show(msg, SimpleToast.LONG);
      },
      () => {
        setVerifying(false);
        SimpleToast.show('Network Error. Please try again.', SimpleToast.SHORT);
      },
    );
  };

  const handleWebViewNavChange = navState => {
    const url = navState?.url || '';
    if (url.includes('aadhar/digilocker/callback') && !verifyTriggeredRef.current) {
      verifyTriggeredRef.current = true;
      completeDigiLockerVerification(sessionId);
    }
  };

  const confirmLogout = () => {
    POST_WITH_TOKEN(
      DELETE_ACCOUNT,
      {},
      () => {
        Dispatch(isAuth(false));
        Dispatch(userDetails({}));
      },
      error => {
        SimpleToast.show(
          error?.message ||
          LocalizedStrings.Settings?.accountDeleteFailed ||
          'Failed to delete account',
          SimpleToast.SHORT,
        );
      },
      () => {
        SimpleToast.show(
          LocalizedStrings.Settings?.networkError ||
          'Network error. Please try again.',
          SimpleToast.SHORT,
        );
      },
    );
  };

  return (
    <CommanView>
      <Header
        title={'Aadhaar Verification'}
        style_title={{ fontFamily: Font?.Manrope_SemiBold }}
        source_arrow={ImageConstant?.BackArrow}
        onBackPressFun={confirmLogout}
        centerIcon={true}
        onBackPress={true}
        centerIconSource={ImageConstant?.logo}
      />

      <View
        style={{
          borderWidth: 1,
          borderColor: '#EBEBEA',
          padding: 20,
          borderRadius: 12,
        }}
      >
        <Typography
          size={16}
          type={Font?.Poppins_SemiBold}
          textAlign={'center'}
          style={{ marginBottom: 10, color: '#111827' }}
        >
          Verify Aadhaar via DigiLocker
        </Typography>

        <Typography
          size={13}
          textAlign={'center'}
          style={{ marginBottom: 20, color: '#6B7280', lineHeight: 20 }}
        >
          Tap the button below to securely sign in to DigiLocker and verify your Aadhaar details with your consent.
        </Typography>

        {errorMsg ? (
          <Typography
            size={12}
            textAlign={'center'}
            style={{ color: '#DC2626', marginBottom: 12 }}
          >
            {errorMsg}
          </Typography>
        ) : null}

        <Button
          title={verifying ? 'Verifying Aadhaar...' : 'Verify with DigiLocker'}
          onPress={startDigiLocker}
          style={{ marginTop: 10 }}
          icon={ImageConstant?.Arrow}
          loader={isLoading || verifying}
          disabled={isLoading || verifying}
        />

        <Typography size={12} textAlign={'center'} style={{ marginTop: 24, color: '#6B7280' }}>
          {LocalizedStrings.Auth?.aadhaar_info ||
            'We use Aadhaar for identity verification and to prevent fraudulent listings, enhancing trust within the Sahayya community.'}
        </Typography>
      </View>

      <Modal
        visible={Boolean(digiLockerUrl)}
        animationType="slide"
        onRequestClose={() => setDigiLockerUrl(null)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.webViewHeader}>
            <TouchableOpacity
              onPress={() => setDigiLockerUrl(null)}
              style={styles.closeBtn}
            >
              <Typography size={14} type={Font?.Poppins_SemiBold} style={{ color: '#DC2626' }}>
                Cancel
              </Typography>
            </TouchableOpacity>
            <Typography size={15} type={Font?.Poppins_SemiBold} style={{ color: '#111827' }}>
              DigiLocker Verification
            </Typography>
            <TouchableOpacity
              onPress={() => {
                if (!verifyTriggeredRef.current) {
                  verifyTriggeredRef.current = true;
                  completeDigiLockerVerification(sessionId);
                }
              }}
              style={styles.doneBtn}
            >
              <Typography size={13} type={Font?.Poppins_SemiBold} style={{ color: '#2563EB' }}>
                Done
              </Typography>
            </TouchableOpacity>
          </View>

          {digiLockerUrl ? (
            <WebView
              source={{ uri: digiLockerUrl }}
              onNavigationStateChange={handleWebViewNavChange}
              startInLoadingState={true}
              renderLoading={() => (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator size="large" color="#D98579" />
                </View>
              )}
              javaScriptEnabled={true}
              domStorageEnabled={true}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </CommanView>
  );
};

export default Aadhaar;

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  webViewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  closeBtn: {
    padding: 6,
  },
  doneBtn: {
    padding: 6,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});
