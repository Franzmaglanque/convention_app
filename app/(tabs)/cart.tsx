
import BarcodeScanner from '@/components/BarcodeScanner';
import PaymentSelectionModal from '@/components/modals/CartPaymentSelectionModal';
import ItemList from '@/components/modals/ItemList';
import SMSModal from '@/components/modals/SmsModal';
import { useToast } from '@/components/ToastProvider';
import { useAuth } from '@/hooks/useAuth';
import { newOrder, useCancelOrder, useCompleteOrder, useSaveLoyaltyCard, useSyncCart } from '@/hooks/useOrder';
import { useEposQrPayment, useProcessPayment, usePwalletDebit, useSaveCashPayment, useSaveCreditCardPayment, useScanPwalletQr, useSkyroPayment } from '@/hooks/usePayment';
import { useScanProduct } from '@/hooks/useProduct';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

// Puregold POS Theme Colors
const PUREGOLD = {
  primary: '#1E5631',         // Puregold dark forest green
  primaryLight: '#EBF5EE',    // Calm green tint for badges / highlights
  primaryBorder: '#A3D9B5',
  slate900: '#0F172A',        // Dark slate for headings and totals
  slate800: '#1E293B',        // Primary text
  slate600: '#475569',        // Secondary labels & barcodes
  slate400: '#94A3B8',        // Disabled / subtle icons
  slate100: '#F1F5F9',        // Steppers & light surfaces
  slate50: '#F8FAFC',         // App background
  border: '#E2E8F0',          // Subtle divider/borders
  white: '#FFFFFF',
  danger: '#DC2626',          // Destructive red
  dangerLight: '#FEF2F2',
  dangerBorder: '#FECACA',
  amber: '#D97706',           // Warm notice amber
  amberLight: '#FFFBEB',
  amberBorder: '#FDE68A',
};

// Validation schema using Zod
const paymentSchema = z.object({
  paymentType: z.enum(['PWALLET', 'GCASH', 'CASH','CREDIT_DEBIT_CARD']),
  amount: z.string()
    .min(1, 'Amount is required')
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: 'Please enter a valid amount',
    }),
  referenceNumber: z.string().optional(),
  cashBill: z.string().optional(),
  cashChange: z.string().optional()
})
.refine((data) => data.paymentType, {
  message: 'Payment method is required',
  path: ['paymentType'],
})
.refine((data) => {
  // Custom validation for reference number based on payment type
  if (data.paymentType === 'PWALLET' || data.paymentType === 'GCASH') {
    return data.referenceNumber && data.referenceNumber.trim().length > 0;
  }
  return true;
}, {
  message: 'Reference number is required for PWALLET and GCASH',
  path: ['referenceNumber'],
})
.refine((data)=> {
  if(data.paymentType === 'CASH'){
    // For CASH payments, cashBill is required and must be valid
    if (!data.cashBill || isNaN(parseFloat(data.cashBill)) || parseFloat(data.cashBill) <= 0) {
      return false;
    }
    const cashBill = parseFloat(data.cashBill);
    const amount = parseFloat(data.amount || '0');
    return cashBill >= amount;
  }
  return true;
}, {
  message: 'Cash bill must be greater than or equal to the amount',
  path: ['cashBill'],
})
.refine((data)=> {
  if(data.paymentType === 'CASH'){
    // For CASH payments, cashBill must be present and valid
    return data.cashBill && !isNaN(parseFloat(data.cashBill)) && parseFloat(data.cashBill) > 0;
  }
  return true;
}, {
  message: 'Please enter a valid cash bill amount',
  path: ['cashBill'],
});

type PaymentFormData = z.infer<typeof paymentSchema>;
export type TerminalType = 'GCASH' | 'TANGENT';
export type CardType = 'CREDIT' | 'DEBIT' | 'QRPH' | 'GCASH' | string;
interface CartItem {
  product: {
    id: number;
    description: string;
    price: string;
    sku: string;
    barcode?: string;
  };
  quantity: number;
}



export default function CartScreen() {


  const { showSuccess, showError, showInfo } = useToast();
  const { user } = useAuth();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showTransactionTypeModal, setShowTransactionTypeModal] = useState(false);
  const [showCardInputModal, setShowCardInputModal] = useState(false);
  const [showSmsModal, setShowSmsModal] = useState(false);
  const [customerCardNumber, setCustomerCardNumber] = useState('');
  const [isCardedTransaction, setIsCardedTransaction] = useState(false);
  const [isScanningCard, setIsScanningCard] = useState(false);
  const [payments, setPayments] = useState<Array<{
    type: 'PWALLET' | 'GCASH' | 'CASH' | 'CREDIT_DEBIT_CARD';
    amount: number;
    referenceNumber?: string;
    cashBill?:number;
    cashChange?: number;
  }>>([]);

  const {
    control,
    handleSubmit,
    formState: { errors, isValid },
    reset,
    setValue,
    watch,
    trigger,
  } = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      paymentType: undefined as any,
      amount: '',
      referenceNumber: '',
      cashBill: '',
      cashChange: '0.00'
    },
    mode: 'onChange',
  });

  const paymentType = watch('paymentType');
  const amount = watch('amount');
  const referenceNumber = watch('referenceNumber');

  const newOrderMutation = newOrder();
  const scanProductMutation = useScanProduct();
  const scanPwalletQrMutation = useScanPwalletQr();
  const pwalletDebitMutation = usePwalletDebit();
  // const updateOrderItemMutation = useUpdateOrderItem();
  // const removeOrderItemMutation = useRemoveOrderItem();
  // const addItemToOrderMutation = useAddItemToOrder();
  const cashPaymentMutation = useSaveCashPayment();
  const completeOrderMutation = useCompleteOrder();
  const cancelOrderMutation = useCancelOrder();
  const creditCardPaymentMutation = useSaveCreditCardPayment();
  const processPaymentMutation = useProcessPayment();
  const eposQrPaymentMutation = useEposQrPayment();
  const syncCartMutation = useSyncCart();
  const skyroPaymentMutation = useSkyroPayment();
  const saveLoyaltyCardMutation = useSaveLoyaltyCard();

  const [showScanner, setShowScanner] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [orderNo, setOrderNo] = useState<string | null>(null);
  const [isCreatingTransaction, setIsCreatingTransaction] = useState(false);
  const [showItemList,setShowItemList] = useState(false);
  const [isCartSynced, setIsCartSynced] = useState(false);
  const [remainingBalance, setRemainingBalance] = useState('');
  const [cardModalMode, setCardModalMode] = useState('new');

  ////

  const amountNum = parseFloat(watch('amount') || '0');
  const cashBillNum = parseFloat(watch('cashBill') || '0');
  const currentPaymentType = watch('paymentType');
  const currentRefNumber = watch('referenceNumber');

  const isAmountValid = !isNaN(amountNum) && amountNum > 0;
  const isRefValid = currentRefNumber && currentRefNumber.trim().length > 0;
  const isCashBillValid = cashBillNum >= amountNum;

  const requiresRefNumber = currentPaymentType === 'PWALLET' || currentPaymentType === 'GCASH' || currentPaymentType === 'CREDIT_DEBIT_CARD';

  const isSubmitDisabled = 
    !currentPaymentType || 
    !isAmountValid || 
    (requiresRefNumber && !isRefValid) ||
    (currentPaymentType === 'CASH' && !isCashBillValid);


  const [showQtyModal, setShowQtyModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [qtyInput, setQtyInput] = useState('');

    ///
  const handleNewTransaction = async () => {
    if (cartItems.length > 0) {
      Alert.alert(
        'Start New Transaction',
        'You have items in the current cart. Starting a new transaction will clear the current cart. Continue?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'New Transaction',
            style: 'destructive',
            onPress: () => setShowTransactionTypeModal(true)
          }
        ]
      );
    } else {
      setShowTransactionTypeModal(true);
    }
  };

  const handleCancelOrder = () => {
    Alert.alert(
      'Cancel Order',
      'Are you sure you want to cancel this order? This will clear all items from the cart.',
      [
        { text: 'Keep Order', style: 'cancel' },
        {
          text: 'Cancel Order',
          style: 'destructive',
          onPress: () => {
            cancelOrderMutation.mutate(
              { order_no:orderNo }, 
              {
                onSuccess: () => {
                  setCartItems([]);
                  setOrderNo(null);
                  setRemainingBalance('');
                  setPayments([]);
                  showSuccess('Order cancelled successfully');
                },
                onError: (error) => {
                  showError('Failed to cancel order on server');
                }
              }
            );
          }
        }
      ]
    );
  };
 
  const createNewTransaction = async (isCarded: boolean = false, cardNumber: string = '') => {
    setIsCreatingTransaction(true);
    try {
      console.log('card number',cardNumber);
      await newOrderMutation.mutate({
            user_id: user?.id || null,
            vendor_code: user?.supplier_code || null,
            customerCardNumber : cardNumber
        },{
        onSuccess: (response) => {
          const orderNo = response.data?.order_no;
          const is_active_transaction = response.data.is_active_transaction;
          console.log('API response',response.data);

          if(is_active_transaction == 'true'){
            console.log('is_active_transaction:');
            showInfo(response.data.message) // This means the user has an active transaction that was not completed. We will resume that transaction instead of creating a new one.
            setOrderNo(orderNo.toString());
            setCartItems(response.data.order_items);
            setPayments(response.data.order_payments);

            // setCustomerCardNumber(response.data.customer_card_no);
            // setCustomerCardNumber("423432");
            setIsCardedTransaction(response.data.isCarded)

            setIsCartSynced(true);
            if (response.data.remaining_balance !== undefined) {
              console.log('setting remaining balance', response.data.remaining_balance);
              setRemainingBalance(response.data.remaining_balance.toString());
            }
          }else{
              if (orderNo) {
                setOrderNo(orderNo.toString());
                setCartItems([]);
                setIsCardedTransaction(isCarded);
              
                if (isCarded && cardNumber) {
                    showSuccess(`Carded transaction started: ${orderNo}\nCustomer Card: ${cardNumber}`);
                } else {
                    showSuccess(`New transaction started: ${orderNo}`);
                }
              } else {
                showError('Failed to get order number from response');
              }
          }
        },
        onError: (error) => {
            console.log('error',error.message)
            showError('Failed to create new transaction. Please try again.');
        },
        onSettled: () => {
          setIsCreatingTransaction(false);
        }
      });
      
    } catch (error) {
      showError('Failed to create new transaction. Please try again.');
    } finally {
      setIsCreatingTransaction(false);
    }
  };

  const handleBarcodeScanned = (barcodeData: string) => {
    if (!orderNo) {
      showError('Please start a new transaction first');
      return;
    }

    scanProductMutation.mutate(
      { barcode: barcodeData,order_no:orderNo },
      {
        onSuccess: (response) => {
          // The response should match ScanProductResponse from product.types.ts
          const productData = response.data;
          
          console.log('Scanned product response:', productData);
          
          // Create a product for the cart with the scanned data
          // The scanned productData should match the Product interface from product.types.ts
          // We need to extend it with additional fields for our cart
          const cartProduct: CartItem['product'] = {
            // Base Product fields from the API response
            description: productData.description || '',
            price: productData.price,
            sku: productData.sku || barcodeData,
            // Additional fields for our cart
            id: productData.id,
            barcode: barcodeData
          };

          // Invalidate sync flag and cached server remaining balance on new item scan
          setIsCartSynced(false);
          setRemainingBalance('');

          // Check if product already exists in cart
          const existingItemIndex = cartItems.findIndex(
            item => item.product.barcode === barcodeData
          );

          if (existingItemIndex >= 0) {
            // Update quantity if product exists
            const updatedItems = [...cartItems];
            updatedItems[existingItemIndex].quantity += 1;
            setCartItems(updatedItems);
            showSuccess(`Added another ${cartProduct.description} to cart`);
          } else {
            // Add new product to cart
            const newItem: CartItem = {
              product: cartProduct,
              quantity: 1
            };
            setCartItems([...cartItems, newItem]);
            showSuccess(`Added ${cartProduct.description} to cart`);
          }

          setShowScanner(false);
        },
        onError: (error: any) => {
          // Handle API error (product not found, network error, etc.)
          console.error('Scan error:', error);
          setShowScanner(false);
          
          // Check if it's a "not found" error
          if (error.response?.status === 404 || error.message?.includes('not found')) {
            showError('Product not found.');
          } else if (error.response?.status === 401) {
            showError('Session expired. Please login again.');
          } else {
            showError('Failed to scan product. Please try again.');
          }
        }
      }
    );
  };

  const removeItem = (item: CartItem) => {
    Alert.alert('Remove Item', 'Remove this item from the cart?', [
        { text: 'Cancel', style: 'cancel' },
        {
            text: 'Remove',
            style: 'destructive',
            onPress: () => {
                // removeOrderItemMutation.mutate(
                //     { order_no: orderNo!, product_id: item.product.id },
                //     {
                //         onSuccess: () => {
                //             setCartItems(prev =>
                //                 prev.filter(i => i.product.id !== item.product.id)
                //             );
                //             showInfo('Item removed');
                //         },
                //         onError: () => {
                //             showError('Failed to remove item. Please try again.');
                //         }
                //     }
                // );
                setIsCartSynced(false);
                setRemainingBalance('');
                setCartItems(prev =>
                    prev.filter(i => i.product.id !== item.product.id)
                );
                showInfo('Item removed');
            }
        }
    ]);
  };

  const calculateSubtotal = () => {
    return cartItems.reduce(
      (total, item) => total + (parseFloat(item.product.price) * item.quantity),
      0
    );
  };

  const calculateTotalItems = () => {
    return cartItems.reduce((total, item) => total + item.quantity, 0);
  };

  const calculateTotal = () => {
    return calculateSubtotal(); // Remove tax
  };

  const calculateRemainingBalance = () => {
    // If no payments have been processed yet, the balance due is strictly the local cart total
    if (payments.length === 0) {
      return calculateTotal();
    }
    
    if (remainingBalance !== '' && remainingBalance !== null) {
      console.log('remainingBalance',remainingBalance)
      return parseFloat(remainingBalance);
    }
    const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);

    return Math.max(0, calculateTotal() - totalPaid);
  };
  
  const handleCompleteTransaction = async(customerNumber?:string) => {
    
    setShowSmsModal(false);
    await completeOrderMutation.mutate({
      order_no:orderNo,
      customer_no:customerNumber || null,
      total:calculateTotal().toFixed(2),
      cart_items: cartItems
    },{
      onSuccess: (response) => {
        console.log('handleCompleteTransaction',response);
        reset({
          paymentType: undefined,
          amount: '',
          referenceNumber: '',
        });
        setPayments([]);
        setCartItems([]);
        setOrderNo(null);
        setRemainingBalance('');
        showSuccess(`Order # ${orderNo} has been completed`);
      },
      onError: () => {
          showError('Failed to complete transaction. Please seek assistance for this issue.');
      },
      onSettled: () => {
    
      }
    })
  }

  const handleAdd = (item:CartItem['product']) => {
    setIsCartSynced(false);
    setRemainingBalance('');
    setCartItems(prev => {
      const existingItem = prev.find(i => i.product.id === item.id)
      if(existingItem){
        return prev.map(i => 
          i.product.id === item.id ? { ...i, quantity: i.quantity + 1 }  : i
        )
      }

      return [...prev,{product:item,quantity:1}]
    })
    console.log('add item',item)
  }

  const handleRemove = (item:CartItem['product']) => {
    setIsCartSynced(false);
    setRemainingBalance('');
    setCartItems(prev => {
      const existingItem = prev.find(i => i.product.id === item.id)
      if (existingItem) {
        // 1. If quantity is 2 or more, just decrement it
        if (existingItem.quantity > 1) {
          return prev.map(i => 
            i.product.id === item.id ? { ...i, quantity: i.quantity - 1 } : i
          );
        } 
        // 2. If quantity is exactly 1, REMOVE it from the array entirely
        else {
          return prev.filter(i => i.product.id !== item.id); // Fixed typo here!
        }
      }
      // Fallback if item wasn't found
      return prev;
    })
  }

  const handleSetQty = (qty: number, item: CartItem['product']) => {

   
    console.log('QTTYYYYY', qty, 'ITEMSSSS', item);
    console.log('Setting Quantity...');
    setIsCartSynced(false);
    setRemainingBalance('');
    setCartItems(prev => {
      const existingItem = prev.find(i => i.product.id === item.id)
      if(existingItem){
        return prev.map(i => 
          i.product.id === item.id ? { ...i, quantity: Number(qty)}  : i
        )
      }

      return [...prev,{product:item,quantity: Number(qty)}]
    })
  }

  const handleProceedToCheckout = async () => {
    
    console.log('isCartSynced',isCartSynced);
    if (!isCartSynced || payments.length === 0) {

        try {

          if (!orderNo) throw new Error("Missing Order Number");
          console.log('cart items',cartItems);
          const syncResponse = await syncCartMutation.mutateAsync({
            order_no: orderNo,
            cart_items: cartItems
          });

          if (syncResponse?.data?.remaining_balance !== undefined) {
             setRemainingBalance(syncResponse.data.remaining_balance.toString());
          }

          setIsCartSynced(true);
          setShowPaymentModal(true);

        } catch (error) {
          Alert.alert("Network Error", "Failed to secure cart to the database. Please check connection and try again.");
          return; // STOP! Do not open the payment modal!
        }

    } else {
        setShowPaymentModal(true);
    }
  };

  const handlePaymentError = (error: any, methodLabel: string, refNo?: string) => {
    console.log(`${methodLabel} error:`, error);
    setShowPaymentModal(false);

    const serverMessage = error.response?.data?.message || "";
    
    if (serverMessage.includes("ER_DUP_ENTRY") || serverMessage.includes("Duplicate entry")) {
      showError(`Duplicate Reference Number: "${refNo}" has already been used.`);
    } else {
      showError(`${methodLabel} Payment Failed: ${serverMessage || 'Please try again.'}`);
    }
  };
  const handleConfirmPayment = async(payment_details:any) => {
    console.log('handleConfirmPayment',payment_details);
    console.log('payment method',payment_details.method);


    const amountNum = parseFloat(payment_details.amountPaid);
    const remainingBalance = Number(calculateRemainingBalance().toFixed(2));
    console.log('amountNum',amountNum);
    console.log('remainingBalance',remainingBalance);

    if (!payment_details.method) {
      showError('Please select a payment method');
      return false;
    }

    // Validate reference number for PWALLET/GCASH
    if ((payment_details.method === 'PWALLET' || payment_details.method === 'GCASH') && 
        (!payment_details.referenceNumber || payment_details.referenceNumber.trim().length === 0)) {
      showError('Reference number is required for PWALLET and GCASH');
      return false;
    }

    if (amountNum > remainingBalance) {
      showError('Payment amount cannot exceed remaining balance');
      return false;
    }

    switch (payment_details.method){

      case 'PWALLET':
        try {
          const pwalletResponse = await pwalletDebitMutation.mutateAsync({
            reference_no: payment_details?.referenceNumber ?? "",
            amount: amountNum,
            store_code: 901,
            order_no:orderNo!,
            payment_method:payment_details.method
          });
          console.log('PWALLET PAYMENT RESPONSE',pwalletResponse.data);
          showSuccess('Pwallet payment success');
          setRemainingBalance(pwalletResponse.data.remaining_balance.toString());
          
        } catch (error:any) {
          // console.log('P-WALLET error',error.message);
          // setShowPaymentModal(false)
          // showError(error.message);
          // return false; 
          handlePaymentError(error, payment_details.method, payment_details.referenceNumber);
          return false;
        }
        break;
      
      case 'CASH':
        try {
          const cashPaymentResponse = await cashPaymentMutation.mutateAsync({
            cash_bill:payment_details.cashReceived.toString(),
            cash_change:payment_details.change.toString(),
            amount:amountNum,
            payment_method:payment_details.method,
            order_no:orderNo!,
          });
          console.log('CASH PAYMENT RESPONSE',cashPaymentResponse.data);
          showSuccess('Cash payment success');
          setRemainingBalance(cashPaymentResponse.data.remaining_balance.toString());
          // console.log('CASH PAYMENT RESPONSE',cashPaymentResponse);
        } catch (error) {
          console.log('CASH PAYMENT error',error);
          setShowPaymentModal(false)
          showError('Cash Payment Failed.');
          return false; 
        }
        break;

      case 'CREDIT_DEBIT_CARD':
        try {
          const ccResponse = await creditCardPaymentMutation.mutateAsync({
            amount:amountNum,
            payment_method:payment_details.method,
            order_no:orderNo!,
            reference_no:payment_details.referenceNumber!,
            qr_code_data:payment_details.ccQrData,
            terminal_type:payment_details.terminalType,
            card_type:payment_details.cardType ?? null,

          });
          console.log('CREDIT/DEBIT CARD PAYMENT RESPONSE',ccResponse.data);

          setRemainingBalance(ccResponse.data.remaining_balance.toString());
        } catch (error) {
          handlePaymentError(error, payment_details.method, payment_details.referenceNumber);
          return false;
        }
        break;

      case 'GCASH':
        try {
          const gcashResponse = await processPaymentMutation.mutateAsync({
            order_no:orderNo!,
            payment_method:payment_details.method,
            amount:amountNum,
            reference_no:payment_details.referenceNumber!
          });
          setRemainingBalance(gcashResponse.data.remaining_balance.toString());
          console.log('GCASH RESPONSE',gcashResponse);
        } catch (error:any) {
          handlePaymentError(error, payment_details.method, payment_details.referenceNumber);
          return false;
        }
        break;
      
      case 'GCASH_QRPH':
        try {
          const eposQrResponse = await eposQrPaymentMutation.mutateAsync({
              amount:amountNum,
              payment_method:payment_details.method,
              order_no:orderNo!,
              reference_no:payment_details.referenceNumber!,
              qr_code_data:payment_details.ccQrData,
              terminal_type:payment_details.terminalType,
              card_type:payment_details.cardType ?? null,
          });
          setRemainingBalance(eposQrResponse.data.remaining_balance.toString());
          console.log('EPOS RESPONSE',eposQrResponse);
        } catch (error:any) {
          handlePaymentError(error, payment_details.method, payment_details.referenceNumber);
          return false;
        }
        break;

      case 'SHOPEE_PAY':
        try {
          const shopeePayResponse = await processPaymentMutation.mutateAsync({
            order_no:orderNo!,
            payment_method:payment_details.method,
            amount:amountNum,
            reference_no:payment_details.referenceNumber!
          });
          setRemainingBalance(shopeePayResponse.data.remaining_balance.toString());
          console.log('SHOPEE PAY RESPONSE',shopeePayResponse);
        } catch (error:any) {
          handlePaymentError(error, payment_details.method, payment_details.referenceNumber);
          return false;
        }
        break;
      
      case 'HOME_CREDIT':
        try {
          const homeCreditResponse = await processPaymentMutation.mutateAsync({
            order_no:orderNo!,
            payment_method:payment_details.method,
            amount:amountNum,
            reference_no:payment_details.referenceNumber!
          });
          setRemainingBalance(homeCreditResponse.data.remaining_balance.toString());
          console.log('HOME CREDIT RESPONSE',homeCreditResponse);
        } catch (error:any) {
          handlePaymentError(error, payment_details.method, payment_details.referenceNumber);
          return false;
        }
        break;

      case 'SKYRO':
        try {
          
          const skyroResponse = await skyroPaymentMutation.mutateAsync({
            amount:amountNum,
            payment_method:payment_details.method,
            order_no:orderNo!,
            reference_no:payment_details.referenceNumber!
          });
          console.log()
          setRemainingBalance(skyroResponse.data.remaining_balance.toString());
        } catch (error:any) {
          handlePaymentError(error, payment_details.method, payment_details.referenceNumber);
          return false;
        }
        break;
    }
    
    // For CASH payments, include cashBill and cashChange
    const newPayment = {
      type: payment_details.method,
      amount: amountNum,
      referenceNumber: (payment_details.method === 'PWALLET' || payment_details.method === 'GCASH' || payment_details.method === 'CREDIT_DEBIT_CARD' || payment_details.method === 'SHOPEE_PAY') ? payment_details.referenceNumber : undefined,
      cashBill: payment_details.method === 'CASH' ? parseFloat(payment_details.cashReceived || '0') : undefined,
      cashChange: payment_details.method === 'CASH' ? parseFloat(payment_details.change || '0') : undefined
    };

    setPayments([...payments, newPayment]);
    
    // showSuccess(`Payment of ₱${amountNum.toFixed(2)} added. Remaining balance: ₱${(remainingBalance - amountNum).toFixed(2)}`);
    showSuccess(`Payment Accepted`);

    
    // Reset form
    reset({
      paymentType: undefined,
      amount: '',
      referenceNumber: '',
      cashBill: '',
      cashChange: '0.00'
    });
    setShowPaymentModal(false)
  }

  const openQtyModal = (item: any) => {
    setSelectedItem(item);
    setQtyInput(item.quantity.toString());
    setShowQtyModal(true);
  };

  const isProcessingPayment = 
    cashPaymentMutation.isPending || 
    creditCardPaymentMutation.isPending || 
    pwalletDebitMutation.isPending || 
    processPaymentMutation.isPending;
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerTitle}>Convention Cart</Text>
          <TouchableOpacity
            style={[
              orderNo ? styles.cancelTransactionButton : styles.startTransactionButton,
              (orderNo && payments.length > 0) && styles.cancelOrderButtonDisabled
            ]}
            onPress={orderNo ? handleCancelOrder : handleNewTransaction}
            disabled={isCreatingTransaction || !!(orderNo && payments.length > 0)}
          >
            {isCreatingTransaction ? (
              <ActivityIndicator color={orderNo ? PUREGOLD.danger : "#FFFFFF"} size="small" />
            ) : (
              <>
                <Ionicons 
                  name={orderNo ? "close-circle-outline" : "receipt-outline"} 
                  size={18} 
                  color={(orderNo && payments.length > 0) ? PUREGOLD.slate400 : (orderNo ? PUREGOLD.danger : "#FFFFFF")} 
                />
                <Text style={[
                  orderNo ? styles.cancelTransactionButtonText : styles.startTransactionButtonText,
                  (orderNo && payments.length > 0) && styles.cancelOrderButtonTextDisabled
                ]}>
                  {orderNo ? 'Cancel Order' : 'Start Transaction'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
        
        {orderNo ? (
          <View style={styles.orderInfoContainer}>
            <View style={styles.orderBadgeRow}>
              <View style={styles.orderBadge}>
                <Ionicons name="document-text-outline" size={14} color={PUREGOLD.primary} />
                <Text style={styles.orderNoText}>{orderNo}</Text>
              </View>
              {isCardedTransaction ? (
                <View style={styles.cardedBadge}>
                  <Ionicons name="id-card-outline" size={14} color="#065F46" />
                  <Text style={styles.cardedBadgeText}>Carded</Text>
                </View>
              ) : (
                <TouchableOpacity 
                  style={styles.uncardedBadge}
                  onPress={() =>{
                    setCardModalMode('convert');
                    setShowCardInputModal(true)
                  }}
                >
                  <Ionicons name="person-outline" size={14} color={PUREGOLD.slate600} />
                  <Text style={styles.uncardedBadgeText}>Uncarded</Text>
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.headerStatsText}>
              {calculateTotalItems()} items • ₱{calculateSubtotal().toFixed(2)}
            </Text>
          </View>
        ) : (
          <View style={styles.instructionContainer}>
            <Ionicons name="information-circle-outline" size={18} color={PUREGOLD.amber} />
            <Text style={styles.instructionText}>
              Click "Start Transaction" to begin scanning products
            </Text>
          </View>
        )}
      </View>

      {/* Cart Items */}
      <ScrollView style={styles.cartItemsContainer}>
        {cartItems.length === 0 ? (
          <View style={styles.emptyCartContainer}>
            {orderNo ? (
              <>
                <Ionicons name="barcode-outline" size={64} color="#CCCCCC" />
                <Text style={styles.emptyCartText}>
                  Scan products to add to transaction {orderNo}
                </Text>
                <Text style={styles.emptyCartSubtext}>
                  Use the scan button below to begin
                </Text>
              </>
            ) : (
              <>
                <Ionicons name="cart-outline" size={64} color="#CCCCCC" />
                <Text style={styles.emptyCartText}>
                  No active transaction
                </Text>
                <Text style={styles.emptyCartSubtext}>
                  Start a new transaction to begin scanning
                </Text>
              </>
            )}
          </View>
        ) : (
          cartItems.map((item, index) => (
            <View key={item.product.id} style={styles.cartItem}>
              {/* Top Row: Description & Remove Button */}
              <View style={styles.cartItemTopRow}>
                <View style={styles.cartItemHeaderInfo}>
                  <Text style={styles.productName} numberOfLines={2}>
                    {item.product.description}
                  </Text>
                  <View style={styles.productMetaRow}>
                    <Text style={styles.productBarcode}>
                      Barcode: {item.product.barcode}
                    </Text>
                    <Text style={styles.productMetaDivider}>•</Text>
                    <Text style={styles.productUnitPrice}>
                      ₱{parseFloat(item.product.price).toFixed(2)} each
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    styles.removeButton,
                    payments.length > 0 && styles.removeButtonDisabled
                  ]}
                  onPress={() => {
                    if (payments.length > 0) return;
                    removeItem(item);
                  }}
                  disabled={payments.length > 0}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons 
                    name="trash-outline" 
                    size={18} 
                    color={payments.length > 0 ? PUREGOLD.slate400 : PUREGOLD.danger} 
                  />
                </TouchableOpacity>
              </View>

              {/* Card Divider */}
              <View style={styles.cartItemDivider} />

              {/* Bottom Row: Ergonomic Stepper & Subtotal */}
              <View style={styles.cartItemBottomRow}>
                <View style={styles.quantityControls}>
                  <TouchableOpacity
                    style={[
                      styles.quantityButton,
                      payments.length > 0 && styles.quantityButtonDisabled
                    ]}
                    onPress={() => {
                      if (payments.length > 0) return;
                      handleRemove(item.product);
                    }}
                    disabled={payments.length > 0}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons 
                      name="remove" 
                      size={20} 
                      color={payments.length > 0 ? PUREGOLD.slate400 : PUREGOLD.primary} 
                    />
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    onPress={() => openQtyModal(item)}
                    disabled={payments.length > 0}
                    style={styles.quantityDisplayTouchable}
                  >
                    <View style={styles.quantityDisplay}>
                      <Text
                        style={[
                          styles.quantityText,
                          payments.length > 0 && styles.quantityTextDisabled
                        ]}
                      >
                        {item.quantity}
                      </Text>
                    </View>
                  </TouchableOpacity>
                 
                  <TouchableOpacity
                    style={[
                      styles.quantityButton,
                      payments.length > 0 && styles.quantityButtonDisabled
                    ]}
                    onPress={() => {
                      if (payments.length > 0) return;
                      handleAdd(item.product);
                    }}
                    disabled={payments.length > 0}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons 
                      name="add" 
                      size={20} 
                      color={payments.length > 0 ? PUREGOLD.slate400 : PUREGOLD.primary} 
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.itemTotalContainer}>
                  <Text style={styles.itemTotalLabel}>Subtotal</Text>
                  <Text style={[
                    styles.itemTotal,
                    payments.length > 0 && styles.itemTotalDisabled
                  ]}>
                    ₱{(parseFloat(item.product.price) * item.quantity).toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Cart Summary */}
      {cartItems.length > 0 && (
        <View style={styles.summaryContainer}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total</Text>
            <Text style={styles.summaryValue}>
              ₱{calculateTotal().toFixed(2)}
            </Text>
          </View>
          {payments.map((payment, index) => (
            <View key={index} style={styles.summaryRow}>
              <View style={styles.paymentInfoContainer}>
                <Text style={styles.paymentLabel}>- {payment.type}</Text>
                {payment.referenceNumber && (
                  <Text style={styles.paymentRefLabel}>Ref: {payment.referenceNumber}</Text>
                )}
                {payment.cashBill && (
                  <>
                    <Text style={styles.paymentRefLabel}>Cash Bill: {payment.cashBill}</Text>
                    <Text style={styles.paymentRefLabel}>Cash Change: {payment.cashChange}</Text>
                  </>
                )}
              </View>
              <Text style={styles.paymentValue}>
                ₱{payment.amount.toFixed(2)}
              </Text>
            </View>
          ))}
          {payments.length > 0 && (
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Remaining Balance</Text>
              <Text style={styles.totalValue}>
                {`₱${calculateRemainingBalance().toFixed(2)}`}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Action Buttons - Optimized Dynamic Checkout Bar */}
      <View style={styles.actionButtonsContainer}>
        {/* Left Utility Actions: Scan & Browse */}
        <View style={styles.utilityActionGroup}>
          <TouchableOpacity
            style={[
              styles.utilityButton,
              (!orderNo || payments.length > 0) && styles.utilityButtonDisabled
            ]}
            onPress={() => {
              if (!orderNo) {
                showError('Please start a transaction first');
                return;
              }
              setShowScanner(true);
            }}
            disabled={!orderNo || payments.length > 0}
          >
            <Ionicons 
              name="barcode-outline" 
              size={22} 
              color={(!orderNo || payments.length > 0) ? PUREGOLD.slate400 : PUREGOLD.primary} 
            />
            <Text style={[
              styles.utilityButtonLabel,
              (!orderNo || payments.length > 0) && styles.utilityButtonLabelDisabled
            ]}>
              Scan
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.utilityButton, 
              (!orderNo || payments.length > 0) && styles.utilityButtonDisabled
            ]}
            onPress={() => {
              if (!orderNo) {
                showError('Please start a transaction first');
                return;
              }
              setShowItemList(true);
            }}
            disabled={!orderNo || payments.length > 0}
          >
            <Ionicons 
              name="list-outline" 
              size={22} 
              color={(!orderNo || payments.length > 0) ? PUREGOLD.slate400 : PUREGOLD.primary} 
            />
            <Text style={[
              styles.utilityButtonLabel,
              (!orderNo || payments.length > 0) && styles.utilityButtonLabelDisabled
            ]}>
              Browse
            </Text>
          </TouchableOpacity>
        </View>

        {/* Right Primary Dynamic Action: Pay or Complete & Send SMS */}
        <View style={styles.primaryActionGroup}>
          {cartItems.length > 0 && calculateRemainingBalance() <= 0.01 && payments.length > 0 ? (
            <TouchableOpacity
              style={styles.primaryActionButtonComplete}
              onPress={() => setShowSmsModal(true)}
            >
              <Ionicons name="checkmark-done-circle" size={24} color="#FFFFFF" />
              <Text style={styles.primaryActionText}>Complete & Send SMS</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={[
                styles.primaryActionButtonPay,
                (cartItems.length === 0 || calculateRemainingBalance() <= 0.01 || syncCartMutation.isPending) && styles.primaryActionDisabled
              ]}
              onPress={() => handleProceedToCheckout()} 
              disabled={cartItems.length === 0 || calculateRemainingBalance() <= 0.01 || syncCartMutation.isPending}
            >
              {syncCartMutation.isPending ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons 
                    name="card-outline" 
                    size={22} 
                    color={(cartItems.length === 0 || calculateRemainingBalance() <= 0.01) ? PUREGOLD.slate400 : "#FFFFFF"} 
                  />
                  <Text style={[
                    styles.primaryActionText,
                    (cartItems.length === 0 || calculateRemainingBalance() <= 0.01) && styles.primaryActionTextDisabled
                  ]}>
                    {cartItems.length === 0 
                      ? 'Pay' 
                      : `Pay ₱${calculateRemainingBalance().toFixed(2)}`}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

        {/* Barcode Scanner Modal */}
      <BarcodeScanner
        isVisible={showScanner}
        onBarcodeScanned={handleBarcodeScanned}
        onClose={() => setShowScanner(false)}
        scanDelay={1000}
      />

        {/* Loyalty Card Scanner Modal */}
      <BarcodeScanner
        isVisible={isScanningCard}
        onBarcodeScanned={async(barcodeData) => {
          const trimmedData = barcodeData.trim();
          const regex = /^\d{16}$/;
          if(regex.test(trimmedData)){

            if(cardModalMode == 'convert'){
              try {

                await saveLoyaltyCardMutation.mutateAsync({
                  order_no: orderNo!, 
                  loyalty_card: trimmedData
                });
                setIsCardedTransaction(true);
                setShowCardInputModal(false);
                setCustomerCardNumber('');
                setCardModalMode('new')
              } catch (error) {
                showError('Failed to save loyalty card.');
              }
            }else{
              createNewTransaction(true, trimmedData);
            }

          }else{
            showError("Invalid Loyalty Card Format. Please scan a valid 16-digit card.");
          }

          setCustomerCardNumber('');
          setIsScanningCard(false);
        }}
        onClose={() => setIsScanningCard(false)}
        scanDelay={1000}
      />

        {/* Transaction Type Selection Modal */}
      <Modal
        visible={showTransactionTypeModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowTransactionTypeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.transactionTypeModalContent}>
            <Text style={styles.modalTitle}>Select Transaction Type</Text>
            
            <View style={styles.transactionTypeOptions}>
              <TouchableOpacity
                style={[styles.transactionTypeOption, styles.uncardedOption]}
                onPress={() => {
                  setShowTransactionTypeModal(false);
                  setCardModalMode('new');
                  createNewTransaction(false);
                }}
              >
                <Ionicons name="card-outline" size={32} color="#34C759" />
                <Text style={styles.transactionTypeText}>Uncarded</Text>
                <Text style={styles.transactionTypeSubtext}>Regular transaction</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.transactionTypeOption, styles.cardedOption]}
                onPress={() => {
                  setShowTransactionTypeModal(false);
                  setShowCardInputModal(true);
                }}
              >
                <Ionicons name="id-card-outline" size={32} color="#007AFF" />
                <Text style={styles.transactionTypeText}>Carded</Text>
                <Text style={styles.transactionTypeSubtext}>Customer card required</Text>
              </TouchableOpacity>
            </View>
            
            <TouchableOpacity 
              style={styles.cancelTransactionTypeButton}
              onPress={() => setShowTransactionTypeModal(false)}
            >
              <Text style={styles.cancelTransactionTypeButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

        {/* Card Input Modal */}
      <Modal
        visible={showCardInputModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowCardInputModal(false);
          setCustomerCardNumber('');
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.cardInputModalContent}>
            <Text style={styles.modalTitle}>Enter Customer Card</Text>
            
            <View style={styles.cardInputContainer}>
              <Text style={styles.inputLabel}>Customer Card Number</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Scan or enter card number"
                value={customerCardNumber}
                onChangeText={(text) => setCustomerCardNumber(text.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                autoFocus={true}
              />
              
              <TouchableOpacity
                style={styles.scanCardButton}
                onPress={() => {
                  setShowCardInputModal(false);
                  setIsScanningCard(true);
                }}
              >
                <Ionicons name="barcode-outline" size={24} color="#007AFF" />
                <Text style={styles.scanCardButtonText}>Scan Card</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => {
                  setShowCardInputModal(false);
                  setCustomerCardNumber('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.processButton, !customerCardNumber && styles.processButtonDisabled]}
                disabled={!customerCardNumber}
                onPress={async() => {
                  const trimmedCardNumber = customerCardNumber.trim();
                  const regex = /^\d{16}$/;
                  if(regex.test(trimmedCardNumber)){
                    setShowCardInputModal(false);
                    if(cardModalMode == 'convert'){
                      try {
                        await saveLoyaltyCardMutation.mutateAsync({
                          order_no: orderNo!,
                          loyalty_card: trimmedCardNumber
                        });
                        setIsCardedTransaction(true);
                        setShowCardInputModal(false);
                        setCustomerCardNumber('');
                      } catch (error) {
                        showError('Failed to save loyalty card.');
                      }
                    }else{
                      createNewTransaction(true, trimmedCardNumber);
                    }
                  }else{
                    showError("Invalid Loyalty Card Format. Please enter a 16-digit card number.");
                  }
                  setCustomerCardNumber('');
                }}
              >
                <Text style={styles.processButtonText}>Start Carded Transaction</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <ItemList 
        visible={showItemList}
        onClose={() => setShowItemList(false)}
        onAdd={handleAdd}
        onRemove={handleRemove}
        cartItems={cartItems}
        onSetQty={handleSetQty}
      />

      {/* Payment Selection Modal */}
      <PaymentSelectionModal
        visible={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        balanceDue={calculateRemainingBalance()}
        // onSelectPayment={handlePaymentSelected}
        onConfirmPayment={handleConfirmPayment}
        isProcessing={isProcessingPayment}
      />


      {/* SMS Modal */}
      <SMSModal
        visible={showSmsModal}
        onClose={() => setShowSmsModal(false)}
        onSubmit={handleCompleteTransaction}
      />

      <Modal
        visible={showQtyModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowQtyModal(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.4)',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <View
            style={{
              width: 260,
              backgroundColor: '#fff',
              borderRadius: 14,
              padding: 18,
            }}
          >
            <Text
              style={{
                fontSize: 16,
                fontWeight: '700',
                marginBottom: 12,
              }}
            >
              Set Quantity
            </Text>

            <TextInput
              keyboardType="number-pad"
              autoFocus
              value={qtyInput}
              onChangeText={(value) => {
                const sanitized = value.replace(/[^0-9]/g, '');
                setQtyInput(sanitized);
              }}
              style={{
                borderWidth: 1,
                borderColor: '#D1D1D6',
                borderRadius: 8,
                height: 42,
                paddingHorizontal: 12,
                fontSize: 16,
                marginBottom: 18,
              }}
            />

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'flex-end',
              }}
            >
              <TouchableOpacity
                onPress={() => setShowQtyModal(false)}
                style={{ marginRight: 16 }}
              >
                <Text
                  style={{
                    color: '#8E8E93',
                    fontWeight: '600',
                  }}
                >
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                disabled={Number(qtyInput || '0') === 0}
                onPress={() => {
                  const qty = Number(qtyInput || '0');
                  console.log('set quantity test',qty);
                  if (qty <= 0) {
                    handleRemove(selectedItem.product);
                  } else {
                    handleSetQty(qty, selectedItem.product);
                  }

                  setShowQtyModal(false);
                }}
              >
                <Text
                  style={{
                    fontWeight: '700',
                    color: Number(qtyInput || '0') === 0 ? '#999' : '#007AFF'
                  }}
                >
                  OK
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // ==========================================
  // MAIN SCREEN & HEADER
  // ==========================================
  container: {
    flex: 1,
    backgroundColor: PUREGOLD.slate50,
  },
  header: {
    backgroundColor: PUREGOLD.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: PUREGOLD.border,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: PUREGOLD.slate900,
    flex: 1,
  },
  headerStatsText: {
    fontSize: 14,
    color: PUREGOLD.slate600,
    fontWeight: '600',
  },
  
  // ==========================================
  // TRANSACTION BADGES & BUTTONS (HEADER)
  // ==========================================
  startTransactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PUREGOLD.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
    marginLeft: 12,
  },
  startTransactionButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: PUREGOLD.white,
  },
  cancelTransactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PUREGOLD.dangerLight,
    borderWidth: 1,
    borderColor: PUREGOLD.dangerBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
    marginLeft: 12,
  },
  cancelTransactionButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: PUREGOLD.danger,
  },
  cancelOrderButtonDisabled: {
    backgroundColor: PUREGOLD.slate100,
    borderColor: PUREGOLD.border,
  },
  cancelOrderButtonTextDisabled: {
    color: PUREGOLD.slate400,
  },
  orderInfoContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PUREGOLD.primaryLight,
    borderWidth: 1,
    borderColor: PUREGOLD.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 5,
  },
  orderNoText: {
    fontSize: 13,
    fontWeight: '700',
    color: PUREGOLD.primary,
  },
  cardedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  cardedBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
  },
  uncardedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PUREGOLD.slate100,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
    borderWidth: 1,
    borderColor: PUREGOLD.border,
  },
  uncardedBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: PUREGOLD.slate600,
  },
  instructionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PUREGOLD.amberLight,
    borderWidth: 1,
    borderColor: PUREGOLD.amberBorder,
    padding: 10,
    borderRadius: 8,
    gap: 8,
  },
  instructionText: {
    fontSize: 13,
    color: '#92400E',
    flex: 1,
    fontWeight: '500',
  },

  // ==========================================
  // CART & ITEMS
  // ==========================================
  cartItemsContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  emptyCartContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyCartText: {
    fontSize: 16,
    fontWeight: '600',
    color: PUREGOLD.slate600,
    marginTop: 16,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyCartSubtext: {
    fontSize: 13,
    color: PUREGOLD.slate400,
    textAlign: 'center',
  },
  cartItem: {
    backgroundColor: PUREGOLD.white,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: PUREGOLD.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  cartItemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cartItemHeaderInfo: {
    flex: 1,
    marginRight: 12,
  },
  productName: {
    fontSize: 15,
    fontWeight: '600',
    color: PUREGOLD.slate900,
    lineHeight: 20,
    marginBottom: 4,
  },
  productMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  productBarcode: {
    fontSize: 12,
    color: PUREGOLD.slate600,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  productMetaDivider: {
    fontSize: 12,
    color: PUREGOLD.slate400,
  },
  productUnitPrice: {
    fontSize: 12,
    fontWeight: '600',
    color: PUREGOLD.primary,
  },
  removeButton: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: PUREGOLD.dangerLight,
  },
  removeButtonDisabled: {
    opacity: 0.3,
    backgroundColor: PUREGOLD.slate100,
  },
  cartItemDivider: {
    height: 1,
    backgroundColor: PUREGOLD.border,
    marginVertical: 10,
  },
  cartItemBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PUREGOLD.slate100,
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: PUREGOLD.border,
  },
  quantityButton: {
    width: 34,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PUREGOLD.white,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: PUREGOLD.border,
  },
  quantityButtonDisabled: {
    backgroundColor: PUREGOLD.slate100,
    borderColor: PUREGOLD.border,
  },
  quantityDisplayTouchable: {
    minWidth: 44,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityDisplay: {
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityText: {
    fontSize: 16,
    fontWeight: '700',
    color: PUREGOLD.slate900,
  },
  quantityTextDisabled: {
    color: PUREGOLD.slate400,
  },
  itemTotalContainer: {
    alignItems: 'flex-end',
  },
  itemTotalLabel: {
    fontSize: 11,
    color: PUREGOLD.slate600,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
  },
  itemTotal: {
    fontSize: 17,
    fontWeight: '700',
    color: PUREGOLD.slate900,
  },
  itemTotalDisabled: {
    color: PUREGOLD.slate400,
  },

  // ==========================================
  // CART SUMMARY & ACTION BOTTOM BAR
  // ==========================================
  summaryContainer: {
    backgroundColor: PUREGOLD.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: PUREGOLD.border,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 13,
    color: PUREGOLD.slate600,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: PUREGOLD.slate900,
  },
  totalRow: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: PUREGOLD.border,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: PUREGOLD.slate900,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: PUREGOLD.primary,
  },
  paymentLabel: {
    fontSize: 13,
    color: PUREGOLD.primary,
    fontWeight: '600',
  },
  paymentValue: {
    fontSize: 13,
    fontWeight: '600',
    color: PUREGOLD.primary,
  },
  paymentInfoContainer: {
    flexDirection: 'column',
  },
  paymentRefLabel: {
    fontSize: 11,
    color: PUREGOLD.slate600,
    marginTop: 1,
  },

  // Optimized Bottom Action Bar
  actionButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: PUREGOLD.white,
    borderTopWidth: 1,
    borderTopColor: PUREGOLD.border,
    gap: 12,
  },
  utilityActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  utilityButton: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: PUREGOLD.slate50,
    borderWidth: 1,
    borderColor: PUREGOLD.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  utilityButtonDisabled: {
    backgroundColor: PUREGOLD.slate100,
    borderColor: PUREGOLD.border,
    opacity: 0.6,
  },
  utilityButtonLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: PUREGOLD.slate800,
    marginTop: 2,
  },
  utilityButtonLabelDisabled: {
    color: PUREGOLD.slate400,
  },
  primaryActionGroup: {
    flex: 1,
  },
  primaryActionButtonPay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PUREGOLD.primary,
    height: 52,
    borderRadius: 12,
    gap: 8,
    shadowColor: PUREGOLD.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  primaryActionButtonComplete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PUREGOLD.primary,
    height: 52,
    borderRadius: 12,
    gap: 8,
    shadowColor: PUREGOLD.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  primaryActionDisabled: {
    backgroundColor: PUREGOLD.slate100,
    borderWidth: 1,
    borderColor: PUREGOLD.border,
    elevation: 0,
    shadowOpacity: 0,
  },
  primaryActionText: {
    fontSize: 16,
    fontWeight: '700',
    color: PUREGOLD.white,
  },
  primaryActionTextDisabled: {
    color: PUREGOLD.slate400,
  },

  // ==========================================
  // TRANSACTION & CARD MODALS
  // ==========================================
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  transactionTypeModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  transactionTypeOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 12,
  },
  transactionTypeOption: {
    flex: 1,
    padding: 20,
    borderWidth: 2,
    borderColor: '#E5E5EA',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uncardedOption: {
    borderColor: '#34C759',
    backgroundColor: '#F0FFF4',
  },
  cardedOption: {
    borderColor: '#007AFF',
    backgroundColor: '#F0F7FF',
  },
  transactionTypeText: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 4,
  },
  transactionTypeSubtext: {
    fontSize: 12,
    color: '#666666',
    textAlign: 'center',
  },
  cancelTransactionTypeButton: {
    padding: 16,
    alignItems: 'center',
  },
  cancelTransactionTypeButtonText: {
    color: '#FF3B30',
    fontWeight: '600',
    fontSize: 16,
  },
  cardInputModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  cardInputContainer: {
    marginBottom: 20,
  },
  scanCardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: '#F0F7FF',
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  scanCardButtonText: {
    color: '#007AFF',
    fontWeight: '600',
    fontSize: 16,
  },

  // ==========================================
  // NEW OPTIMIZED PAYMENT MODAL
  // ==========================================
  paymentModalContent: {
    backgroundColor: '#F2F2F7', 
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingBottom: 0,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  closeIcon: {
    position: 'absolute',
    right: 16,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  
  // Payment Modal Summary Card
  summaryCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    marginVertical: 12,
  },
  remainingBalanceAction: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  remainingBalanceLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  remainingBalanceHint: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  remainingBalanceRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  remainingBalanceAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#007AFF',
    marginRight: 8,
  },

  // Payment Modal Grid
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#8E8E93',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  paymentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  paymentCard: {
    width: '31%', 
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  paymentCardSelected: {
    borderColor: '#007AFF', 
  },
  paymentIcon: {
    marginBottom: 8,
  },
  paymentCardText: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
  },

  // Payment Modal Footer
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  footerCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    borderRadius: 10,
    backgroundColor: '#F2F2F7',
  },
  footerCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8E8E93',
  },
  footerSubmitBtn: {
    flex: 2,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    borderRadius: 10,
    backgroundColor: '#007AFF',
  },
  footerSubmitBtnDisabled: {
    backgroundColor: '#A1C6EA',
  },
  footerSubmitText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },

  // ==========================================
  // SHARED INPUTS & UTILITIES
  // ==========================================
  inputSectionCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  inputContainer: {
    marginBottom: 16,
  },
  rowInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  flex1: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 14,
    color: '#3A3A3C',
    marginBottom: 6,
    fontWeight: '500',
  },
  textInput: {
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1C1C1E',
  },
  disabledInput: {
    backgroundColor: '#E5E5EA',
    color: '#8E8E93',
  },
  errorInput: {
    borderColor: '#FF3B30',
    backgroundColor: '#FF3B3010',
  },
  errorBorder: {
    borderColor: '#FF3B30',
  },
  errorText: {
    color: '#FF3B30',
    fontSize: 12,
    marginTop: 4,
  },
  qrInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  qrScanButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginLeft: 8,
  },
  qrScanText: {
    color: '#FFF',
    fontWeight: '600',
    marginLeft: 4,
  },
  helperText: {
    fontSize: 12,
    color: '#666666',
    marginTop: 4,
    marginLeft: 4,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  processButton: {
    flex: 2,
    backgroundColor: '#34C759',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  processButtonDisabled: {
    backgroundColor: '#E5E5EA',
  },
  processButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  payButton: {
    backgroundColor: '#007AFF', // Your active primary blue (adjust if yours is different)
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  // ✨ Add this right below it:
  payButtonDisabled: {
    backgroundColor: '#E5E5EA', // A neutral, inactive gray
    opacity: 0.7, // Slightly fades the button to show it can't be tapped
  },
});
