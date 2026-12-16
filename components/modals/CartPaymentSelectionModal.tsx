import { CardType, TerminalType } from '@/app/(tabs)/cart';
import { useValidatePin } from '@/hooks/useAuth';
import { useScanPwalletQr } from '@/hooks/usePayment';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import BarcodeScanner from '../BarcodeScanner';
import { useToast } from '../ToastProvider';

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(value);
};

export type PaymentMethod = 'CASH' | 'GCASH' | 'GCASH_QRPH' | 'PWALLET' | 'CREDIT_DEBIT_CARD' | 'HOME_CREDIT' | 'SHOPEE_PAY' | 'SKYRO';

export interface PaymentDetails {
  method: PaymentMethod;
  amountPaid: number;
  referenceNumber?: string;
  cashReceived?: number;
  change?: number;
  ccQrData?: string;
  // ✨ NEW: Add the new fields
  terminalType?: TerminalType;
  cardType?: CardType;
}

interface PaymentSelectionModalProps {
  visible: boolean;
  onClose: () => void;
  balanceDue: number;
  onConfirmPayment: (details: PaymentDetails) => void;
  isProcessing: boolean; // ✨ NEW: Tell the modal when the API is running
}

const roundMoney = (amount: number): number => {
  return Math.round(amount * 100) / 100;
};

export default function PaymentSelectionModal({ 
  visible, 
  onClose, 
  balanceDue, 
  onConfirmPayment,
  isProcessing
}: PaymentSelectionModalProps) {
  
  const { showSuccess, showError, showInfo } = useToast();
  
  // --- STATE ---
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [paymentScanner, setPaymentScanner] = useState(false);
  const [ccQrData, setCcQrData] = useState('');
  // ✨ NEW: Credit Card Sub-flow States
  const [terminalType, setTerminalType] = useState<TerminalType | null>(null);
  const [cardType, setCardType] = useState<CardType | null>(null);
  const [maskedCardNo, setMaskedCardNo] = useState('');

  const { mutate: validatePin, isPending } = useValidatePin();
  
  // Form States
  const [inputAmount, setInputAmount] = useState(''); // Starts empty now!
  const [cashReceived, setCashReceived] = useState('');
  const [referenceNo, setReferenceNo] = useState('');


  // const [isOverrideVisible, setIsOverrideVisible] = useState(false);
  const [isPinModalVisible, setIsPinModalVisible] = useState(false);
  const [treasuryPin, setTreasuryPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [isTangentAuthorized, setIsTangentAuthorized] = useState(false);


  const scanPwalletQrMutation = useScanPwalletQr();
  

  // Reset state when modal opens/closes
  useEffect(() => {
    if (visible) {
      setSelectedMethod(null);
      setInputAmount(''); 
      setCashReceived('');
      setReferenceNo('');
      
      // ✨ Hard reset on visibility change
      setIsTangentAuthorized(false);
      setTreasuryPin('');
      setPinError('');
      setTerminalType(null);
      setCardType(null);
      setMaskedCardNo('');
    }
  }, [visible, balanceDue]);

  const isAmountHidden =
    selectedMethod === 'GCASH' ||
    selectedMethod === 'GCASH_QRPH' ||
    (selectedMethod as string) === 'GCASH_QR' ||
    selectedMethod === 'CREDIT_DEBIT_CARD';

  useEffect(() => {
    if (selectedMethod === 'CREDIT_DEBIT_CARD') {
      setTerminalType('GCASH');
      // ✨ FIX: Start as null since GCash terminal doesn't specify card type
      setCardType(null); 
      setIsTangentAuthorized(false);
    } else if (selectedMethod === 'GCASH_QRPH') {
      setTerminalType('GCASH');
      setCardType('QRPH');
      setIsTangentAuthorized(false);
    }
  }, [selectedMethod]);

  // --- CONFIG ---
  const paymentOptions = [
    // { id: 'CASH', title: 'Cash', icon: 'cash-outline', color: '#34C759' },
    { id: 'GCASH', title: 'GCash', icon: 'phone-portrait-outline', color: '#007AFF' },
    { id: 'GCASH_QRPH', title: 'QRPh', icon: 'qr-code-outline', color: '#0052CC' },
    { id: 'PWALLET', title: 'P-Wallet', icon: 'wallet-outline', color: '#FF9500' },
    { id: 'CREDIT_DEBIT_CARD', title: 'Credit / Debit Card', icon: 'card-outline', color: '#5856D6' },
    { id: 'HOME_CREDIT', title: 'Home Credit', icon: 'home-outline', color: '#FF2D55' },
    { id: 'SHOPEE_PAY', title: 'Shopee Pay', icon: 'bag-check-outline', color: '#FF3B30' },
    // { id: 'SKYRO', title: 'Skyro', icon: 'wallet-outline', color: '#007AFF' },
  ];

  const handleConfirm = () => {
    if (!selectedMethod) return;
    console.log('Confirming payment with method:', selectedMethod);
    const amount = roundMoney(parseFloat(inputAmount) || 0);

    // Prevent submitting 0 amount
    if (amount <= 0) {
      Alert.alert(
        'Invalid Amount',
        (isAmountHidden && selectedMethod !== 'GCASH')
          ? 'Please scan the payment QR code first to get the amount.'
          : 'Please enter an amount greater than 0.'
      );
      return;
    }
      const received = roundMoney(parseFloat(cashReceived) || 0);
    if (selectedMethod === 'CASH') {
    
      if (received < amount) {
        Alert.alert('Invalid Amount', 'Cash received cannot be less than the amount to pay.');
        return;
      }
      onConfirmPayment({
        method: selectedMethod,
        amountPaid: amount,
        cashReceived: received,
        change: roundMoney(received - amount)
      });
    } else {
      if (!referenceNo && (selectedMethod === 'PWALLET' || selectedMethod === 'CREDIT_DEBIT_CARD' || selectedMethod === 'GCASH_QRPH')) {
        Alert.alert('Missing Info', 'Please scan or enter the reference / approval code.');
        return;
      }
      onConfirmPayment({
        method: selectedMethod,
        amountPaid: Number(amount),
        referenceNumber: referenceNo,
        cashReceived: Number(cashReceived),
        change: roundMoney(received - amount),
        ccQrData: ccQrData,
        terminalType:terminalType ?? undefined,
        cardType:cardType ?? undefined
      });

      if (selectedMethod === 'CREDIT_DEBIT_CARD' || selectedMethod === 'GCASH_QRPH') {
        setTerminalType(null);
        setCardType(null);
        setMaskedCardNo('');
        setIsTangentAuthorized(false);
      }
    }
  };

  // --- RENDERERS ---
  const renderMethodList = () => (
    <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
      {paymentOptions.map((option) => (
        <TouchableOpacity 
          key={option.id} 
          style={styles.paymentRow}
          onPress={() => {
            setSelectedMethod(option.id as PaymentMethod);
            setInputAmount(''); // Starts blank by default!
            setReferenceNo('');
            setCcQrData('');
            setMaskedCardNo('');
            setCashReceived('');
          }}
        >
          <View style={[styles.iconContainer, { backgroundColor: `${option.color}15` }]}>
            <Ionicons name={option.icon as any} size={24} color={option.color} />
          </View>
          <Text style={styles.paymentTitle}>{option.title}</Text>
          <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
        </TouchableOpacity>
      ))}
      <View style={{ height: 40 }} />
    </ScrollView>
  );

  // Helper function to render the reusable "Amount to Pay" row with the auto-fill button
  const renderAmountInputSection = () => {
    const isQrMethod = selectedMethod === 'GCASH_QRPH';
    const isCardOnGcash =
      selectedMethod === 'CREDIT_DEBIT_CARD' && terminalType === 'GCASH';

    const shouldDisable = isQrMethod || isCardOnGcash;

    return (
      <>
        {isAmountHidden ? (
          <Text style={styles.inputLabel}>Amount</Text>
        ) : (
          <View style={styles.amountHeaderRow}>
            <Text style={styles.inputLabelClean}>Amount to Pay</Text>
            <TouchableOpacity onPress={() => setInputAmount(roundMoney(balanceDue).toString())}>
              <Text style={styles.fillBalanceText}>Pay Full: {formatCurrency(balanceDue)}</Text>
            </TouchableOpacity>
          </View>
        )}
        <TextInput
          style={styles.textInput}
          keyboardType="decimal-pad"
          value={inputAmount}
          onChangeText={setInputAmount}
          placeholder="0.00"
          editable={!shouldDisable}
        />
      </>
    );
  };

  const renderPaymentForm = () => {
    const numericCashReceived = parseFloat(cashReceived) || 0;
    const numericAmountToPay = parseFloat(inputAmount) || 0;
    const change = roundMoney(numericCashReceived - numericAmountToPay);
    return (
      <View style={styles.formContainer}>
        {/* CASH FORM */}
        {selectedMethod === 'CASH' && (
          <>
            {renderAmountInputSection()}

            <Text style={styles.inputLabel}>Cash Received</Text>
            <TextInput
              style={styles.textInput}
              keyboardType="decimal-pad"
              placeholder="0.00"
              value={cashReceived}
              onChangeText={setCashReceived}
            />

            <View style={styles.staticAmountRow}>
              <Text style={styles.inputLabel}>Change</Text>
              <Text style={[styles.staticAmountValue, { color: change >= 0 ? '#34C759' : '#FF3B30' }]}>
                {change >= 0 ? formatCurrency(change) : '₱0.00'}
              </Text>
            </View>
          </>
        )}

        {/* PWALLET FORM */}
        {['PWALLET','GCASH','SHOPEE_PAY','HOME_CREDIT'].includes(selectedMethod || '') && (
          <>
            <Text style={styles.inputLabel}>{selectedMethod} Reference Number</Text>
            <View style={styles.rowInput}>
              <TextInput
                style={[styles.textInput, styles.flexInput, styles.disabledInput]}
                placeholder="Scan QR to decode..."
                value={referenceNo}
                editable={false} 
              />
              <TouchableOpacity style={styles.scanButton} onPress={() =>setPaymentScanner(true)}>
                <Ionicons name="qr-code-outline" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            {renderAmountInputSection()}
          </>
        )}

        {/* QRPH (GCASH QRPH RECEIPT SCAN) FORM */}
        {selectedMethod === 'GCASH_QRPH' && (
          <>
            {!referenceNo ? (
              <TouchableOpacity 
                style={styles.qrphScanCard} 
                onPress={() => setPaymentScanner(true)}
                activeOpacity={0.7}
              >
                <View style={styles.qrphIconCircle}>
                  <Ionicons name="qr-code-outline" size={32} color="#0052CC" />
                </View>
                <Text style={styles.qrphCardTitle}>Scan Receipt QR Code</Text>
                <Text style={styles.qrphCardSubtitle}>
                  Scan the QR code printed on the customer's terminal payment receipt
                </Text>
                <View style={styles.qrphCardButton}>
                  <Ionicons name="camera-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.qrphCardButtonText}>Open Scanner</Text>
                </View>
              </TouchableOpacity>
            ) : (
              <View style={styles.qrphScannedBadge}>
                <View style={styles.qrphScannedHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                    <Text style={styles.qrphScannedTitle}>Receipt Scanned</Text>
                  </View>
                  <TouchableOpacity onPress={() => setPaymentScanner(true)}>
                    <Text style={styles.qrphRescanText}>Re-scan</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.qrphScannedRef} numberOfLines={1}>
                  Reference Number: {referenceNo}
                </Text>
              </View>
            )}

            <Text style={styles.inputLabel}>Reference Number</Text>
            <View style={styles.rowInput}>
              <TextInput
                style={[styles.textInput, styles.flexInput]}
                placeholder="Scan receipt QR or enter code"
                value={referenceNo}
                onChangeText={setReferenceNo}
              />
            </View>

            {renderAmountInputSection()}
          </>
        )}

        {/* CREDIT CARD FORM */}
        {selectedMethod === 'CREDIT_DEBIT_CARD' && (
          <>
            {/* TERMINAL SELECTION (COMMENTED OUT - DEFAULTED TO GCASH)
            <View style={{ marginBottom: 16 }}>
              <Text style={styles.inputLabel}>Select Terminal Used</Text>
              <View style={styles.rowInput}>
                <TouchableOpacity 
                  style={[styles.toggleBtn, terminalType === 'GCASH' && styles.toggleBtnActive]}
                  onPress={() => {
                      setTerminalType('GCASH');
                      setCardType('CREDIT');
                      setCardType(null);
                      setIsTangentAuthorized(false);
                  }}
                >
                  <Text style={[styles.toggleBtnText, terminalType === 'GCASH' && styles.toggleBtnTextActive]}>GCash Terminal</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.toggleBtn, terminalType === 'TANGENT' && styles.toggleBtnActive]}
                  onPress={() => {
                    setIsPinModalVisible(true)
                  }}
                >
                  <Text style={[styles.toggleBtnText, terminalType === 'TANGENT' && styles.toggleBtnTextActive]}>Tangent Terminal</Text>
                </TouchableOpacity>
              </View>
            </View>

            {terminalType === 'TANGENT' && (
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.inputLabel}>Select Card Type</Text>
                <View style={styles.rowInput}>
                  <TouchableOpacity 
                    style={[styles.toggleBtn, cardType === 'CREDIT' && styles.toggleBtnActive]}
                    onPress={() => setCardType('CREDIT')}
                  >
                    <Text style={[styles.toggleBtnText, cardType === 'CREDIT' && styles.toggleBtnTextActive]}>Credit Card</Text>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={[styles.toggleBtn, cardType === 'DEBIT' && styles.toggleBtnActive]}
                    onPress={() => setCardType('DEBIT')}
                  >
                    <Text style={[styles.toggleBtnText, cardType === 'DEBIT' && styles.toggleBtnTextActive]}>Debit Card</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            */}

            { (terminalType === 'GCASH' || (terminalType === 'TANGENT' && cardType !== null)) && (
              <>
                {!referenceNo ? (
                  <TouchableOpacity 
                    style={styles.qrphScanCard} 
                    onPress={() => setPaymentScanner(true)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.qrphIconCircle}>
                      <Ionicons name="card-outline" size={32} color="#0052CC" />
                    </View>
                    <Text style={styles.qrphCardTitle}>Scan Card Receipt QR Code</Text>
                    <Text style={styles.qrphCardSubtitle}>
                      Scan the QR code printed on the customer's terminal payment receipt
                    </Text>
                    <View style={styles.qrphCardButton}>
                      <Ionicons name="camera-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.qrphCardButtonText}>Open Scanner</Text>
                    </View>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.qrphScannedBadge}>
                    <View style={styles.qrphScannedHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                        <Text style={styles.qrphScannedTitle}>Receipt Scanned</Text>
                      </View>
                      <TouchableOpacity onPress={() => setPaymentScanner(true)}>
                        <Text style={styles.qrphRescanText}>Re-scan</Text>
                      </TouchableOpacity>
                    </View>
                    {maskedCardNo ? (
                      <>
                        <Text style={styles.qrphScannedRef} numberOfLines={1}>
                          Card # : {maskedCardNo}
                        </Text>
                        <Text style={styles.qrphScannedRef} numberOfLines={1}>
                          Card Type : {cardType || 'N/A'}
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.qrphScannedRef} numberOfLines={1}>
                        Approval Code : {referenceNo}
                      </Text>
                    )}
                  </View>
                )}

                <Text style={styles.inputLabel}>Approval Code</Text>
                <View style={styles.rowInput}>
                  <TextInput
                    style={[styles.textInput, styles.flexInput]}
                    placeholder="Scan receipt QR or enter code"
                    value={referenceNo}
                    onChangeText={setReferenceNo}
                    editable={terminalType !== 'GCASH'}
                  />
                </View>

                {renderAmountInputSection()}
              </>
            )}
          </>
        )}

        {/* GCASH / HOME CREDIT / SHOPEE PAY */}
        {['SKYRO'].includes(selectedMethod || '') && (
          <>
            <Text style={styles.inputLabel}>Reference Number</Text>
             <TextInput
               style={styles.textInput}
               placeholder="Enter reference number"
               value={referenceNo}
               onChangeText={setReferenceNo}
             />
             {renderAmountInputSection()}

             
          </>
        )}

        {/* CONFIRM BUTTON */}
        <TouchableOpacity 
            style={[
              styles.confirmButton, 
              // Add isProcessing to the disabled style check
              isProcessing && styles.confirmButtonDisabled
            ]} 
            onPress={handleConfirm}
            // Actually disable the button physically
            disabled={isProcessing}
          >
            {/* Show the spinner if processing, otherwise show text */}
            {isProcessing ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.confirmButtonText}>Confirm Payment trrest</Text>
            )}
        </TouchableOpacity>
      </View>
    );
  };

  const handlePaymentScanned = async (paymentData: string) => {
    console.log('paymentData',paymentData);
    console.log('selected_method',selectedMethod);
    switch (selectedMethod) {
      case 'CREDIT_DEBIT_CARD':
        try {
          const dataPart = paymentData.split('|');
          if (dataPart.length !== 6) {
            Alert.alert('Invalid QR Format', 'Invalid Credit Card QR format. Expected 6 fields.');
            setPaymentScanner(false);
            return;
          }
          // 6 parts: [0] timestamp, [1] terminal_id, [2] masked_pan, [3] brand, [4] approval_code, [5] amount
          setCcQrData(paymentData);
          setTerminalType('GCASH');
          setMaskedCardNo(dataPart[2]?.trim());
          setCardType(dataPart[3]?.trim());
          setReferenceNo(dataPart[4]?.trim());
          setInputAmount(dataPart[5]?.trim());
          showSuccess('Credit Card receipt scanned successfully!');
          setPaymentScanner(false);
        } catch (error) {
          Alert.alert('Error', 'Credit Card Scan Failed.');
          setPaymentScanner(false);
        }
        break;

      case 'GCASH':
        try {
          if (paymentData.includes('|')) {
            const dataPart = paymentData.split('|');
            if (dataPart.length >= 5) {
              setCcQrData(paymentData);
              setTerminalType('GCASH');
              setCardType(dataPart[2]?.trim());
              setReferenceNo(dataPart[3]?.trim());
              if (dataPart[4] && !isNaN(parseFloat(dataPart[4]))) {
                setInputAmount(dataPart[4].trim());
              }
            } else if (dataPart.length >= 2) {
              setCcQrData(paymentData);
              setReferenceNo(dataPart[0]?.trim());
              if (dataPart[1] && !isNaN(parseFloat(dataPart[1]))) {
                setInputAmount(dataPart[1].trim());
              }
            } else {
              setReferenceNo(paymentData.trim());
            }
          } else {
            setReferenceNo(paymentData.trim());
          }
          setPaymentScanner(false);
          // console.log('paymentData',paymentData);
        } catch (error) {
          Alert.alert('Error', 'GCash Scan Failed.');
          setPaymentScanner(false);
        }
        break;

      case 'GCASH_QRPH':
        try {
          const dataPart = paymentData.split('|');
          if (dataPart.length !== 5) {
            Alert.alert('Invalid QR Format', 'Invalid QRPh receipt format. Expected 5 fields.');
            setPaymentScanner(false);
            return;
          }
          // 5 parts: [0] timestamp, [1] terminal_id, [2] issuer / channel, [3] reference_no, [4] amount
          setCcQrData(paymentData);
          setTerminalType('GCASH');
          setCardType(dataPart[2]?.trim());
          setReferenceNo(dataPart[3]?.trim());
          setInputAmount(dataPart[4]?.trim());
          showSuccess('Receipt QR scanned successfully!');
          setPaymentScanner(false);
        } catch (error) {
          Alert.alert('Error', 'Receipt QR Scan Failed.');
          setPaymentScanner(false);
        }
        break;

      case 'PWALLET':
        try {
          await scanPwalletQrMutation.mutate({
                  QrCode: paymentData,
            },{
              onSuccess: (response) => {
                setReferenceNo((response.data.reference_no).toString()); 
                setPaymentScanner(false);
                setPaymentScanner(false);
              },
              onError: () => {
                setPaymentScanner(false);
                Alert.alert('Error', 'IInvalid Pwallet Qr Code');
              },
              onSettled: () => {
            
              }
          });
        } catch (error) {
           Alert.alert('Error', 'Pwallet Scan Failed.');
           setPaymentScanner(false);
        }
        break;

      case 'SHOPEE_PAY':
        try {
          setReferenceNo(paymentData);
          setPaymentScanner(false);
          setReferenceNo(paymentData);
        } catch (error) {
           Alert.alert('Error', 'Shopee Pay Scan Failed.');
           setPaymentScanner(false);
        }
        break;

      case 'HOME_CREDIT':
        try {
          setReferenceNo(paymentData);
          setPaymentScanner(false);
          setReferenceNo(paymentData);
        } catch (error) {
           Alert.alert('Error', 'Home Credit Scan Failed.');
           setPaymentScanner(false);
        }
        break;
    }
  };
  
  const handleAuthorizeTangent = () => {

    console.log('pin',treasuryPin);
    validatePin({
      pin_code:treasuryPin
    }, {
      onSuccess: (data) => {
        console.log('handleAuthorizeTangent',data);
        setIsTangentAuthorized(true);
        setTerminalType('TANGENT');
        setIsPinModalVisible(false);
        setTreasuryPin('');
        setPinError('');
      },
      onError: (error) => {
        console.log('validatePin',error);
        showError('Invalid PIN. Please try again.')
      }
    });
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="slide">
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.bottomSheetOverlay}
        >
          <View style={styles.bottomSheetContent}>
            
            <View style={styles.sheetHeader}>
              {selectedMethod ? (
                <TouchableOpacity onPress={() => {
                  setSelectedMethod(null);
                  setReferenceNo('');
                  setInputAmount('');
                  setCcQrData('');
                  setMaskedCardNo('');
                  setCashReceived('');
                  setTerminalType(null);
                  setCardType(null);
                  setIsTangentAuthorized(false);
                }} style={styles.backButton}>
                  <Ionicons name="arrow-back" size={24} color="#007AFF" />
                </TouchableOpacity>
              ) : <View style={{ width: 24 }} />}

              <Text style={styles.sheetTitle}>
                {selectedMethod ? `Process ${paymentOptions.find(o => o.id === selectedMethod)?.title}` : 'Select Payment'}
              </Text>

              <TouchableOpacity 
                onPress={() => {
                  onClose();
                  // ✨ Reset everything on CLOSE
                  setSelectedMethod(null);
                  setReferenceNo('');
                  setInputAmount('');
                  setCcQrData('');
                  setMaskedCardNo('');
                  setCashReceived('');
                  setTerminalType(null);
                  setCardType(null);
                  setIsTangentAuthorized(false);
                }}
              >
                <Ionicons name="close-circle" size={28} color="#C7C7CC" />
              </TouchableOpacity>
            </View>

            {!selectedMethod && (
              <View style={styles.balanceContainer}>
                <Text style={styles.balanceLabel}>Amount Due</Text>
                <Text style={styles.balanceValue}>{formatCurrency(balanceDue)}</Text>
              </View>
            )}

            {selectedMethod ? renderPaymentForm() : renderMethodList()}

          </View>
        </KeyboardAvoidingView>
      </Modal>

      
      <BarcodeScanner
        isVisible={paymentScanner}
        onBarcodeScanned={handlePaymentScanned}
        onClose={() => setPaymentScanner(false)}
        scanDelay={1000}
      />

      <Modal
        visible={isPinModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsPinModalVisible(false)}
      >
        <KeyboardAvoidingView 
          style={styles.pinModalOverlay} 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.pinModalContent}>
            <View style={styles.pinHeaderIcon}>
              <Ionicons name="lock-closed" size={32} color="#007AFF" />
            </View>
            <Text style={styles.pinModalTitle}>Treasury Authorization</Text>
            <Text style={styles.pinModalSubtitle}>
              Tangent terminal is restricted. Please ask Treasury to enter their PIN to proceed.
            </Text>

            <TextInput
              style={styles.pinInput}
              secureTextEntry
              keyboardType="numeric"
              maxLength={6}
              value={treasuryPin}
              onChangeText={(text) => {
                setTreasuryPin(text);
                setPinError('');
              }}
              placeholder="Enter PIN"
              autoFocus={true}
              editable={!isPending}
            />

            <View style={styles.pinActions}>
              <TouchableOpacity 
                style={styles.pinCancelButton}
                onPress={() => {
                  setIsPinModalVisible(false);
                  setTreasuryPin('');
                  setPinError('');
                }}
              >
                <Text style={styles.pinCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[
                  styles.pinConfirmButton,
                  isPending && { opacity: 0.7 } // Dim button while loading
                ]}
                onPress={handleAuthorizeTangent}
                disabled={isPending} // ✨ Prevent double taps
              >
                {/* ✨ Swap text for a spinner so the UI feels responsive */}
                {isPending ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.pinConfirmText}>Authorize</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bottomSheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  bottomSheetContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%', paddingBottom: Platform.OS === 'ios' ? 30 : 20 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: '#1C1C1E' },
  backButton: { padding: 4, marginLeft: -4 },
  
  balanceContainer: { alignItems: 'center', paddingVertical: 24, backgroundColor: '#F8F8F9', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' },
  balanceLabel: { fontSize: 14, color: '#8E8E93', fontWeight: '500', marginBottom: 4 },
  balanceValue: { fontSize: 36, fontWeight: '800', color: '#1C1C1E' },
  
  sheetList: { paddingHorizontal: 16, paddingTop: 16 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' },
  iconContainer: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  paymentTitle: { flex: 1, fontSize: 16, fontWeight: '600', color: '#1C1C1E' },
  
  // Form Styles
  formContainer: { padding: 20 },
  
  // New Styles for the Amount Header Row
  amountHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, marginTop: 16 },
  inputLabelClean: { fontSize: 14, fontWeight: '600', color: '#8E8E93' },
  fillBalanceText: { fontSize: 14, fontWeight: '700', color: '#007AFF' },
  
  inputLabel: { fontSize: 14, fontWeight: '600', color: '#8E8E93', marginBottom: 8, marginTop: 16 },
  textInput: { backgroundColor: '#F2F2F7', borderRadius: 10, padding: 16, fontSize: 18, color: '#1C1C1E', fontWeight: '500' },
  disabledInput: { color: '#8E8E93', backgroundColor: '#E5E5EA' },
  rowInput: { flexDirection: 'row', gap: 12 },
  flexInput: { flex: 1 },
  scanButton: { backgroundColor: '#007AFF', borderRadius: 10, width: 56, alignItems: 'center', justifyContent: 'center' },
  
  staticAmountRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7', paddingBottom: 16 },
  staticAmountValue: { fontSize: 24, fontWeight: '700', color: '#1C1C1E' },

  confirmButton: { backgroundColor: '#34C759', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 32 },
  confirmButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  confirmButtonDisabled: {
    backgroundColor: '#E5E5EA', // iOS system gray
    opacity: 0.7,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  toggleBtnActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  toggleBtnText: {
    color: '#8E8E93',
    fontWeight: '600',
    fontSize: 14,
  },
  toggleBtnTextActive: {
    color: '#FFFFFF',
  },

  // QRPh Receipt Scan Styles
  qrphScanCard: {
    backgroundColor: '#F0F5FF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CCE0FF',
    borderStyle: 'dashed',
    padding: 20,
    alignItems: 'center',
    marginBottom: 8,
  },
  qrphIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: '#0052CC',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  qrphCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0052CC',
    marginBottom: 4,
  },
  qrphCardSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 14,
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  qrphCardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0052CC',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  qrphCardButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  qrphScannedBadge: {
    backgroundColor: '#F2F9F4',
    borderWidth: 1,
    borderColor: '#D1E7DD',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  qrphScannedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  qrphScannedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E5631',
  },
  qrphRescanText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0052CC',
  },
  qrphScannedRef: {
    fontSize: 13,
    color: '#4B5563',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 2,
  },

  // ✨ NEW: PIN Modal Styles
  pinModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pinModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  pinHeaderIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E5F1FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  pinModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 8,
  },
  pinModalSubtitle: {
    fontSize: 14,
    color: '#8E8E93',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  pinInput: {
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    width: '100%',
    padding: 16,
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
    color: '#1C1C1E',
    fontWeight: '700',
    marginBottom: 8,
  },
  pinErrorText: {
    color: '#FF3B30',
    fontSize: 14,
    marginBottom: 16,
    fontWeight: '500',
  },
  pinActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 16,
  },
  pinCancelButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
  },
  pinCancelText: {
    color: '#1C1C1E',
    fontSize: 16,
    fontWeight: '600',
  },
  pinConfirmButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  pinConfirmText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});