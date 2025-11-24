'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, Coffee, Sandwich, Cake, CheckCircle, XCircle, Moon, Sun, Plus, Minus, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import toast, { Toaster } from 'react-hot-toast';

interface MenuItem {
  id: string;
  name: string;
  price: number;
  icon: React.ComponentType<{ className?: string }>;
}

interface OrderItem {
  item: MenuItem;
  quantity: number;
}

interface MenuCategory {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  items: MenuItem[];
}

const menuCategories: MenuCategory[] = [
  {
    id: 'coffee',
    name: '커피',
    icon: Coffee,
    items: [
      { id: 'americano', name: '아메리카노', price: 3000, icon: Coffee },
      { id: 'latte', name: '카페라테', price: 4000, icon: Coffee },
      { id: 'mocha', name: '카페모카', price: 4500, icon: Coffee },
      { id: 'tea', name: '녹차', price: 2500, icon: Coffee },
    ]
  },
  {
    id: 'food',
    name: '음식',
    icon: Sandwich,
    items: [
      { id: 'sandwich', name: '샌드위치', price: 5500, icon: Sandwich },
      { id: 'cake', name: '케이크', price: 4000, icon: Cake },
    ]
  }
];

// 다국어 텍스트
const translations = {
  ko: {
    title: '바이브 오더',
    subtitle: '시니어 친화형 음성 주문 시스템',
    menu: '메뉴',
    orderList: '주문 목록',
    orderHistory: '최근 주문 히스토리',
    voiceOrder: '음성으로 주문하기',
    listening: '듣고 있어요...',
    recognizedSpeech: '인식된 말:',
    noOrders: '주문이 없습니다.',
    totalAmount: '총 금액:',
    order: '주문하기',
    reset: '초기화',
    orderAdded: '주문이 추가되었습니다!',
    orderCompleted: '주문이 완료되었습니다!',
    orderReset: '주문이 초기화되었습니다.',
    quantityIncreased: '수량이 증가했습니다.',
    quantityDecreased: '수량이 감소했습니다.',
    orderDeleted: '주문이 삭제되었습니다.',
    listeningStart: '듣고 있어요',
    browserNotSupported: '이 브라우저는 음성 인식을 지원하지 않습니다.',
    micPermissionDenied: '마이크 권한이 거부되었습니다. 브라우저 설정에서 마이크 권한을 허용해 주세요.',
    noSpeech: '음성이 감지되지 않았습니다. 다시 시도해 주세요.',
    micNotFound: '마이크를 찾을 수 없습니다.',
    networkError: '네트워크 오류가 발생했습니다.',
    micPermissionNeeded: '마이크 권한이 필요합니다.',
  },
  en: {
    title: 'Vibe Order',
    subtitle: 'Senior-friendly Voice Ordering System',
    menu: 'Menu',
    orderList: 'Order List',
    orderHistory: 'Recent Order History',
    voiceOrder: 'Order by Voice',
    listening: 'Listening...',
    recognizedSpeech: 'Recognized Speech:',
    noOrders: 'No orders yet.',
    totalAmount: 'Total Amount:',
    order: 'Place Order',
    reset: 'Reset',
    orderAdded: 'Order added!',
    orderCompleted: 'Order completed!',
    orderReset: 'Orders reset.',
    quantityIncreased: 'Quantity increased.',
    quantityDecreased: 'Quantity decreased.',
    orderDeleted: 'Order deleted.',
    listeningStart: 'Listening',
    browserNotSupported: 'This browser does not support speech recognition.',
    micPermissionDenied: 'Microphone permission denied. Please allow microphone access in browser settings.',
    noSpeech: 'No speech detected. Please try again.',
    micNotFound: 'Microphone not found.',
    networkError: 'Network error occurred.',
    micPermissionNeeded: 'Microphone permission required.',
  }
};

export default function Home() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [error, setError] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.SpeechRecognition || window.webkitSpeechRecognition ? '' : '이 브라우저는 음성 인식을 지원하지 않습니다.';
    }
    return '';
  });
  const [darkMode, setDarkMode] = useState(false);
  const [activeCategory, setActiveCategory] = useState('coffee');
  const [orderHistory, setOrderHistory] = useState<OrderItem[][]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('vibeOrderHistory');
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });
  const [language, setLanguage] = useState<'ko' | 'en'>('ko');
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  // 다국어 번역 함수
  const t = useCallback((key: string) => {
    return translations[language][key as keyof typeof translations.ko] || key;
  }, [language]);

  const parseQuantity = (speech: string, itemName: string): number => {
    const lowerSpeech = speech.toLowerCase();
    const itemIndex = lowerSpeech.indexOf(itemName.toLowerCase());
    if (itemIndex === -1) return 1;

    const context = lowerSpeech.slice(Math.max(0, itemIndex - 10), itemIndex + itemName.length + 10);
    const numberMatch = context.match(/(\d+|한|두|세|네|다섯)/);
    if (numberMatch) {
      const num = numberMatch[1];
      if (num === '한') return 1;
      if (num === '두') return 2;
      if (num === '세') return 3;
      if (num === '네') return 4;
      if (num === '다섯') return 5;
      return parseInt(num) || 1;
    }
    return 1;
  };

  const processOrder = useCallback((speech: string) => {
    const allItems = menuCategories.flatMap(cat => cat.items);
    const matchedItems = allItems.filter(item => speech.includes(item.name));
    if (matchedItems.length > 0) {
      setOrders(prev => {
        const newOrders = [...prev];
        matchedItems.forEach(item => {
          const quantity = parseQuantity(speech, item.name);
          const existing = newOrders.find(o => o.item.id === item.id);
          if (existing) {
            existing.quantity += quantity;
          } else {
            newOrders.push({ item, quantity });
          }
        });
        return newOrders;
      });
      toast.success(t('orderAdded'));
    } else {
      toast.error('메뉴를 찾을 수 없습니다.');
    }
  }, [language]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = language === 'ko' ? 'ko-KR' : 'en-US';

        rec.onstart = () => {
          setIsListening(true);
          setError('');
        };
        rec.onend = () => setIsListening(false);
        rec.onresult = (event: SpeechRecognitionEvent) => {
          const result = event.results[0][0].transcript;
          setTranscript(result);
          processOrder(result);
        };
        rec.onerror = (event: SpeechRecognitionErrorEvent) => {
          let errorMessage = t('browserNotSupported');
          switch (event.error) {
            case 'not-allowed':
              errorMessage = t('micPermissionDenied');
              break;
            case 'no-speech':
              errorMessage = t('noSpeech');
              break;
            case 'audio-capture':
              errorMessage = t('micNotFound');
              break;
            case 'network':
              errorMessage = t('networkError');
              break;
            default:
              errorMessage += event.error;
          }
          setError(errorMessage);
          toast.error(errorMessage);
        };

        recognitionRef.current = rec;
      }
    }
  }, [processOrder, language, t]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // PWA Service Worker 등록
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
          console.log('Service Worker 등록 성공:', registration);
        })
        .catch((error) => {
          console.log('Service Worker 등록 실패:', error);
        });
    }
  }, []);

  const saveOrderHistory = (orders: OrderItem[]) => {
    const newHistory = [orders, ...orderHistory.slice(0, 9)]; // 최근 10개만 저장
    setOrderHistory(newHistory);
    localStorage.setItem('vibeOrderHistory', JSON.stringify(newHistory));
  };

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
  };

  const speak = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === 'ko' ? 'ko-KR' : 'en-US'; // 언어 설정
      utterance.rate = 0.8; // 속도
      utterance.pitch = 1; // 음높이
      window.speechSynthesis.speak(utterance);
    }
  };

  const startListening = async () => {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      if (recognitionRef.current) {
        recognitionRef.current.start();
        speak(t('listeningStart'));
      }
    } catch {
      setError(t('micPermissionNeeded'));
      toast.error(t('micPermissionNeeded'));
    }
  };

  const clearOrders = () => {
    setOrders([]);
    setTranscript('');
    toast.success(t('orderReset'));
  };

  const updateQuantity = (itemId: string, delta: number) => {
    setOrders(prev => {
      const newOrders = prev.map(order => 
        order.item.id === itemId 
          ? { ...order, quantity: Math.max(0, order.quantity + delta) }
          : order
      ).filter(order => order.quantity > 0);
      return newOrders;
    });
    toast.success(delta > 0 ? t('quantityIncreased') : t('quantityDecreased'));
  };

  const removeOrder = (itemId: string) => {
    setOrders(prev => prev.filter(order => order.item.id !== itemId));
    toast.success(t('orderDeleted'));
  };

  const submitOrder = () => {
    saveOrderHistory(orders);
    const orderSummary = orders.map(o => `${o.item.name} ${o.quantity}${language === 'ko' ? '개' : ''}`).join(', ');
    speak(`${t('orderCompleted')} ${orderSummary}`);
    toast.success(t('orderCompleted') + '\n' + orders.map(o => `${o.item.name} x${o.quantity}`).join('\n'), { duration: 5000 });
  };

  const totalPrice = orders.reduce((sum, o) => sum + o.item.price * o.quantity, 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:to-gray-800 p-4">
      <Toaster position="top-center" />
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-8 relative"
        >
          <motion.button
            onClick={toggleDarkMode}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="absolute top-0 right-0 p-3 bg-gray-200 dark:bg-gray-700 rounded-full shadow-lg hover:shadow-xl transition-all duration-300"
          >
            {darkMode ? <Sun className="w-6 h-6 text-yellow-500" /> : <Moon className="w-6 h-6 text-blue-500" />}
          </motion.button>
          <motion.button
            onClick={() => setLanguage(language === 'ko' ? 'en' : 'ko')}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="absolute top-0 right-16 p-3 bg-blue-200 dark:bg-blue-700 rounded-full shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <span className="text-sm font-bold text-blue-700 dark:text-blue-300">
              {language === 'ko' ? 'EN' : 'KO'}
            </span>
          </motion.button>
          <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-4">
            {t('title')}
          </h1>
          <p className="text-2xl text-gray-600 dark:text-gray-300">{t('subtitle')}</p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* 메뉴 섹션 */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8"
          >
            <h2 className="text-3xl font-semibold mb-6 text-gray-800 dark:text-white flex items-center gap-2">
              <Coffee className="w-8 h-8 text-blue-500" />
              {t('menu')}
            </h2>
            
            {/* 카테고리 탭 */}
            <div className="flex gap-2 mb-6">
              {menuCategories.map((category) => (
                <motion.button
                  key={category.id}
                  onClick={() => setActiveCategory(category.id)}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-300 ${
                    activeCategory === category.id
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  <category.icon className="w-5 h-5" />
                  {category.name}
                </motion.button>
              ))}
            </div>

            {/* 메뉴 아이템 */}
            <div className="grid grid-cols-2 gap-6">
              {menuCategories.find(cat => cat.id === activeCategory)?.items.map((item, index) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                  className="bg-gradient-to-br from-white to-gray-50 dark:from-gray-700 dark:to-gray-600 rounded-xl p-6 border border-gray-200 dark:border-gray-600 hover:shadow-lg transition-all duration-300 hover:scale-105"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <item.icon className="w-8 h-8 text-blue-500" />
                    <h3 className="text-xl font-medium text-gray-800 dark:text-white">{item.name}</h3>
                  </div>
                  <p className="text-2xl font-bold text-gray-600 dark:text-gray-300">{item.price}원</p>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* 주문 섹션 */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="space-y-6"
          >
            {/* 음성 인식 */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
              <motion.button
                onClick={startListening}
                disabled={isListening || !!error}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white py-6 px-8 rounded-xl text-2xl font-semibold hover:from-blue-600 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 transition-all duration-300 flex items-center justify-center gap-3 shadow-lg"
              >
                <Mic className={`w-8 h-8 ${isListening ? 'animate-pulse' : ''}`} />
                {isListening ? t('listening') : t('voiceOrder')}
              </motion.button>
              {transcript && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-6 text-xl text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 p-4 rounded-lg border-l-4 border-blue-500"
                >
                  <strong>인식된 말:</strong> {transcript}
                </motion.p>
              )}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-3"
                >
                  <XCircle className="w-6 h-6 text-red-500" />
                  <p className="text-red-700 dark:text-red-300">{error}</p>
                </motion.div>
              )}
            </div>

            {/* 주문 목록 */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
              <h2 className="text-3xl font-semibold mb-6 text-gray-800 dark:text-white flex items-center gap-2">
                <CheckCircle className="w-8 h-8 text-green-500" />
                {t('orderList')}
              </h2>
              {orders.length === 0 ? (
                <p className="text-xl text-gray-500 dark:text-gray-400">{t('noOrders')}</p>
              ) : (
                <div className="space-y-4">
                  {orders.map((order, index) => (
                    <motion.div
                      key={order.item.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                      className="flex items-center justify-between border-b-2 border-gray-100 dark:border-gray-700 pb-4 text-xl"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <order.item.icon className="w-6 h-6 text-blue-500" />
                        <span className="text-gray-800 dark:text-white">{order.item.name}</span>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <motion.button
                            onClick={() => updateQuantity(order.item.id, -1)}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className="w-8 h-8 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                          >
                            <Minus className="w-4 h-4" />
                          </motion.button>
                          
                          <span className="w-8 text-center font-semibold text-gray-800 dark:text-white">
                            {order.quantity}
                          </span>
                          
                          <motion.button
                            onClick={() => updateQuantity(order.item.id, 1)}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className="w-8 h-8 bg-green-500 text-white rounded-full flex items-center justify-center hover:bg-green-600 transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </motion.button>
                        </div>
                        
                        <span className="text-gray-600 dark:text-gray-300 font-semibold w-20 text-right">
                          {order.item.price * order.quantity}원
                        </span>
                        
                        <motion.button
                          onClick={() => removeOrder(order.item.id)}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          className="w-8 h-8 bg-gray-500 text-white rounded-full flex items-center justify-center hover:bg-gray-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-6 text-3xl font-bold text-gray-800 dark:text-white"
              >
                {t('totalAmount')} {totalPrice.toLocaleString()}원
              </motion.p>
            </div>

            {/* 액션 버튼 */}
            <div className="flex gap-4">
              <motion.button
                onClick={submitOrder}
                disabled={orders.length === 0}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="flex-1 bg-gradient-to-r from-green-500 to-emerald-600 text-white py-4 px-6 rounded-xl text-2xl font-semibold hover:from-green-600 hover:to-emerald-700 disabled:from-gray-400 disabled:to-gray-500 transition-all duration-300 flex items-center justify-center gap-2 shadow-lg"
              >
                <CheckCircle className="w-6 h-6" />
                {t('order')}
              </motion.button>
              <motion.button
                onClick={clearOrders}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="flex-1 bg-gradient-to-r from-red-500 to-pink-600 text-white py-4 px-6 rounded-xl text-2xl font-semibold hover:from-red-600 hover:to-pink-700 transition-all duration-300 flex items-center justify-center gap-2 shadow-lg"
              >
                <XCircle className="w-6 h-6" />
                {t('reset')}
              </motion.button>
            </div>
          </motion.div>
        </div>

        {/* 주문 히스토리 */}
        {orderHistory.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.6 }}
            className="mt-8 bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8"
          >
            <h2 className="text-3xl font-semibold mb-6 text-gray-800 dark:text-white flex items-center gap-2">
              <CheckCircle className="w-8 h-8 text-green-500" />
              {t('orderHistory')}
            </h2>
            <div className="space-y-4 max-h-64 overflow-y-auto">
              {orderHistory.map((pastOrder, historyIndex) => (
                <motion.div
                  key={historyIndex}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: historyIndex * 0.1 }}
                  className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 border border-gray-200 dark:border-gray-600"
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-lg font-semibold text-gray-800 dark:text-white">
                      주문 #{orderHistory.length - historyIndex}
                    </span>
                    <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
                      {pastOrder.reduce((sum, o) => sum + o.item.price * o.quantity, 0).toLocaleString()}원
                    </span>
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-300">
                    {pastOrder.map(o => `${o.item.name} x${o.quantity}`).join(', ')}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
