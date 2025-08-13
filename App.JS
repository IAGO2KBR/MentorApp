import React, { useState, useEffect, useContext, createContext } from 'react';
import { View, Text, TextInput, Button, FlatList, TouchableOpacity, Alert, Platform, StyleSheet, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, collection, query, where, getDocs, onSnapshot, updateDoc, addDoc } from 'firebase/firestore';
import * as Notifications from 'expo-notifications';
import { ChevronRight, Calendar, User, LogOut, CheckSquare, Plus, Trash, Clock, Bell, Settings } from 'lucide-react-native';

// ====================================================================================================
// PASSO 1: CONFIGURAÇÃO INICIAL E ESTRUTURA DO PROJETO
// ====================================================================================================

// ---
// Configuração do Firebase
// ---
// Substitua as credenciais abaixo pelas suas, obtidas no console do Firebase.
// As credenciais são carregadas dinamicamente no ambiente de execução.
const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');

// Inicializa o Firebase e o Firestore
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Contexto de Autenticação para gerenciar o estado do usuário globalmente.
const AuthContext = createContext();

// ====================================================================================================
// PASSO 2: AUTENTICAÇÃO E CONTEXTO GLOBAL
// ====================================================================================================

// ---
// Componente de Provedor de Autenticação
// ---
const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [userInfo, setUserInfo] = useState(null);

    // Carrega o token de autenticação inicial para login automático (se disponível)
    useEffect(() => {
        const signInWithToken = async () => {
            const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;
            if (initialAuthToken) {
                try {
                    await signInWithCustomToken(auth, initialAuthToken);
                } catch (error) {
                    console.error("Erro ao fazer login com token customizado:", error);
                }
            } else {
                await signInAnonymously(auth);
            }
        };

        const init = async () => {
            await signInWithToken();
            setLoading(false);
        };
        init();
    }, []);

    // Monitora a mudança de estado de autenticação do Firebase.
    // Isso garante que o estado do nosso app está sempre sincronizado.
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
            setUser(authUser);
            if (authUser) {
                const userRef = doc(db, 'users', authUser.uid);
                const userSnap = await getDoc(userRef);
                if (userSnap.exists()) {
                    setUserInfo(userSnap.data());
                } else {
                    // Se o usuário não existe no Firestore, criamos um registro.
                    const newUserData = {
                        uid: authUser.uid,
                        email: authUser.email,
                        isMentor: false, // Define o papel padrão como aluno
                        name: '',
                        pushToken: null,
                    };
                    await setDoc(userRef, newUserData);
                    setUserInfo(newUserData);
                }
            } else {
                setUserInfo(null);
            }
            setLoading(false);
        });

        return unsubscribe; // Limpa o listener ao desmontar o componente.
    }, []);

    const value = { user, userInfo, loading, setUserInfo, auth, db };

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

// ---
// Funções de Autenticação
// ---
const login = async (email, password) => {
    try {
        await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
        throw new Error(error.message);
    }
};

const register = async (email, password) => {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const userRef = doc(db, 'users', userCredential.user.uid);
        const newUserData = {
            uid: userCredential.user.uid,
            email: userCredential.user.email,
            isMentor: false,
            name: '',
            pushToken: null,
        };
        await setDoc(userRef, newUserData);
        return newUserData;
    } catch (error) {
        throw new Error(error.message);
    }
};

const logout = async () => {
    try {
        await signOut(auth);
    } catch (error) {
        throw new Error(error.message);
    }
};

// ====================================================================================================
// PASSO 3: TELAS DE NAVEGAÇÃO E AUTENTICAÇÃO
// ====================================================================================================

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// ---
// Tela de Login
// ---
const LoginScreen = ({ navigation }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleLogin = async () => {
        try {
            setError('');
            await login(email, password);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Bem-vindo ao MentorApp</Text>
            <TextInput
                style={styles.input}
                placeholder="E-mail"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
            />
            <TextInput
                style={styles.input}
                placeholder="Senha"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <TouchableOpacity style={styles.buttonPrimary} onPress={handleLogin}>
                <Text style={styles.buttonText}>Entrar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.buttonSecondary} onPress={() => navigation.navigate('Register')}>
                <Text style={styles.buttonTextSecondary}>Ainda não tem conta? Cadastre-se</Text>
            </TouchableOpacity>
        </View>
    );
};

// ---
// Tela de Cadastro
// ---
const RegisterScreen = ({ navigation }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleRegister = async () => {
        try {
            setError('');
            await register(email, password);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Cadastro</Text>
            <TextInput
                style={styles.input}
                placeholder="E-mail"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
            />
            <TextInput
                style={styles.input}
                placeholder="Senha"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <TouchableOpacity style={styles.buttonPrimary} onPress={handleRegister}>
                <Text style={styles.buttonText}>Cadastrar</Text>
            </TouchableOpacity>
        </View>
    );
};

// ====================================================================================================
// PASSO 4: ESTRUTURA DE DADOS NO FIRESTORE
// ====================================================================================================

// ---
// Schemas do Firestore
// ---
// 'users' coleção:
//  - uid (string)
//  - email (string)
//  - name (string)
//  - isMentor (boolean)
//  - pushToken (string)
//
// 'appointments' coleção:
//  - studentId (string)
//  - mentorId (string)
//  - startTime (timestamp)
//  - endTime (timestamp)
//  - status (string: 'scheduled', 'completed', 'canceled')
//
// 'availableSlots' (sub-coleção dentro de cada documento de mentor):
//  - startTime (timestamp)
//  - endTime (timestamp)
//  - isBooked (boolean)

// ====================================================================================================
// PASSO 5: TELAS DO ALUNO E DO MENTOR
// ====================================================================================================

// ---
// Tela Principal do Aluno
// ---
const StudentScreen = () => {
    const { user, userInfo, db } = useContext(AuthContext);
    const [mentors, setMentors] = useState([]);
    const [selectedMentor, setSelectedMentor] = useState(null);
    const [availableSlots, setAvailableSlots] = useState([]);
    const [appointments, setAppointments] = useState([]);

    useEffect(() => {
        const fetchMentors = async () => {
            const mentorsRef = collection(db, 'users');
            const q = query(mentorsRef, where('isMentor', '==', true));
            const querySnapshot = await getDocs(q);
            setMentors(querySnapshot.docs.map(doc => doc.data()));
        };

        if (userInfo && !userInfo.isMentor) {
            fetchMentors();
        }
    }, [userInfo]);

    useEffect(() => {
        if (!user) return;
        const appointmentsRef = collection(db, 'appointments');
        const q = query(appointmentsRef, where('studentId', '==', user.uid));
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const studentAppointments = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setAppointments(studentAppointments);
        });
        return unsubscribe;
    }, [user]);

    const fetchMentorSlots = async (mentorId) => {
        setSelectedMentor(mentors.find(m => m.uid === mentorId));
        const slotsRef = collection(db, `users/${mentorId}/availableSlots`);
        const q = query(slotsRef, where('isBooked', '==', false));
        const querySnapshot = await getDocs(q);
        setAvailableSlots(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    };

    const bookSlot = async (slotId) => {
        if (!selectedMentor) return;
        try {
            const slotRef = doc(db, `users/${selectedMentor.uid}/availableSlots`, slotId);
            await updateDoc(slotRef, { isBooked: true });

            await addDoc(collection(db, 'appointments'), {
                studentId: user.uid,
                mentorId: selectedMentor.uid,
                startTime: availableSlots.find(s => s.id === slotId).startTime,
                endTime: availableSlots.find(s => s.id === slotId).endTime,
                status: 'scheduled',
            });
            Alert.alert("Sucesso", "Mentoria agendada!");
            setSelectedMentor(null);
            setAvailableSlots([]);
        } catch (error) {
            Alert.alert("Erro", "Não foi possível agendar a mentoria.");
            console.error("Erro ao agendar mentoria: ", error);
        }
    };

    const cancelAppointment = async (appointmentId) => {
        try {
            const appointmentRef = doc(db, 'appointments', appointmentId);
            await updateDoc(appointmentRef, { status: 'canceled' });
            Alert.alert("Sucesso", "Mentoria cancelada.");
        } catch (error) {
            Alert.alert("Erro", "Não foi possível cancelar a mentoria.");
            console.error("Erro ao cancelar mentoria: ", error);
        }
    };

    return (
        <ScrollView style={styles.container}>
            <Text style={styles.title}>Olá, {userInfo?.name || userInfo?.email}</Text>
            {selectedMentor ? (
                <View>
                    <Text style={styles.subtitle}>Horários de {selectedMentor.name}</Text>
                    <FlatList
                        data={availableSlots}
                        keyExtractor={item => item.id}
                        renderItem={({ item }) => (
                            <TouchableOpacity style={styles.slotItem} onPress={() => bookSlot(item.id)}>
                                <Text style={styles.slotText}>
                                    {new Date(item.startTime.seconds * 1000).toLocaleString()}
                                </Text>
                            </TouchableOpacity>
                        )}
                    />
                    <TouchableOpacity style={styles.buttonSecondary} onPress={() => setSelectedMentor(null)}>
                        <Text style={styles.buttonTextSecondary}>Voltar para Mentores</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <View>
                    <Text style={styles.subtitle}>Mentores disponíveis</Text>
                    <FlatList
                        data={mentors}
                        keyExtractor={item => item.uid}
                        renderItem={({ item }) => (
                            <TouchableOpacity style={styles.mentorItem} onPress={() => fetchMentorSlots(item.uid)}>
                                <Text style={styles.mentorText}>{item.name || item.email}</Text>
                                <ChevronRight color="#fff" size={20} />
                            </TouchableOpacity>
                        )}
                    />
                    <Text style={[styles.subtitle, {marginTop: 20}]}>Minhas Mentorias Agendadas</Text>
                    <FlatList
                        data={appointments.filter(a => a.status === 'scheduled')}
                        keyExtractor={item => item.id}
                        renderItem={({ item }) => (
                            <View style={styles.appointmentItem}>
                                <View>
                                    <Text style={styles.appointmentText}>
                                        Data: {new Date(item.startTime.seconds * 1000).toLocaleString()}
                                    </Text>
                                    <Text style={styles.appointmentText}>
                                        Status: {item.status}
                                    </Text>
                                </View>
                                <TouchableOpacity onPress={() => cancelAppointment(item.id)}>
                                    <Trash color="#e74c3c" size={24} />
                                </TouchableOpacity>
                            </View>
                        )}
                    />
                </View>
            )}
        </ScrollView>
    );
};

// ---
// Tela Principal do Mentor
// ---
const MentorScreen = () => {
    const { user, userInfo, db } = useContext(AuthContext);
    const [appointments, setAppointments] = useState([]);
    const [newSlotTime, setNewSlotTime] = useState('');

    useEffect(() => {
        if (!user) return;
        const appointmentsRef = collection(db, 'appointments');
        const q = query(appointmentsRef, where('mentorId', '==', user.uid));
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const mentorAppointments = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setAppointments(mentorAppointments);
        });
        return unsubscribe;
    }, [user]);

    const addAvailableSlot = async () => {
        if (!newSlotTime || !user) {
            Alert.alert("Erro", "Por favor, insira um horário válido.");
            return;
        }
        try {
            const [date, time] = newSlotTime.split(' ');
            const [day, month, year] = date.split('/');
            const [hour, minute] = time.split(':');
            const newDate = new Date(year, month - 1, day, hour, minute);

            const slotsRef = collection(db, `users/${user.uid}/availableSlots`);
            await addDoc(slotsRef, {
                startTime: newDate,
                endTime: new Date(newDate.getTime() + 60 * 60 * 1000), // 1 hora de duração
                isBooked: false,
            });
            Alert.alert("Sucesso", "Horário disponível adicionado!");
            setNewSlotTime('');
        } catch (error) {
            Alert.alert("Erro", "Formato de data inválido. Use DD/MM/AAAA HH:MM.");
            console.error("Erro ao adicionar slot: ", error);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Olá, Mentor {userInfo?.name || userInfo?.email}</Text>
            <View style={styles.addSlotContainer}>
                <TextInput
                    style={[styles.input, { flex: 1, marginRight: 10 }]}
                    placeholder="DD/MM/AAAA HH:MM"
                    value={newSlotTime}
                    onChangeText={setNewSlotTime}
                />
                <TouchableOpacity style={styles.buttonPrimary} onPress={addAvailableSlot}>
                    <Plus color="#fff" size={24} />
                </TouchableOpacity>
            </View>
            <Text style={styles.subtitle}>Minhas Próximas Mentorias</Text>
            <FlatList
                data={appointments.filter(a => a.status === 'scheduled')}
                keyExtractor={item => item.id}
                renderItem={({ item }) => (
                    <View style={styles.appointmentItem}>
                        <Text style={styles.appointmentText}>
                            Aluno: {item.studentName || item.studentId}
                        </Text>
                        <Text style={styles.appointmentText}>
                            Data: {new Date(item.startTime.seconds * 1000).toLocaleString()}
                        </Text>
                    </View>
                )}
            />
        </View>
    );
};

// ---
// Tela de Perfil e Configurações
// ---
const ProfileScreen = () => {
    const { user, userInfo, setUserInfo, db } = useContext(AuthContext);
    const [name, setName] = useState(userInfo?.name || '');
    const [isMentor, setIsMentor] = useState(userInfo?.isMentor);

    useEffect(() => {
        setName(userInfo?.name || '');
        setIsMentor(userInfo?.isMentor);
    }, [userInfo]);

    const handleSaveProfile = async () => {
        if (!user) return;
        try {
            const userRef = doc(db, 'users', user.uid);
            await updateDoc(userRef, { name, isMentor });
            setUserInfo({ ...userInfo, name, isMentor });
            Alert.alert("Sucesso", "Perfil atualizado!");
        } catch (error) {
            Alert.alert("Erro", "Não foi possível atualizar o perfil.");
            console.error("Erro ao salvar perfil: ", error);
        }
    };

    const handleLogout = async () => {
        try {
            await logout();
        } catch (error) {
            Alert.alert("Erro", "Não foi possível sair.");
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Meu Perfil</Text>
            <TextInput
                style={styles.input}
                placeholder="Seu nome"
                value={name}
                onChangeText={setName}
            />
            <View style={styles.checkboxContainer}>
                <TouchableOpacity onPress={() => setIsMentor(!isMentor)}>
                    <CheckSquare size={24} color={isMentor ? '#4299e1' : '#ccc'} />
                </TouchableOpacity>
                <Text style={styles.label}>Sou Mentor</Text>
            </View>
            <TouchableOpacity style={styles.buttonPrimary} onPress={handleSaveProfile}>
                <Text style={styles.buttonText}>Salvar Perfil</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.buttonSecondary} onPress={handleLogout}>
                <Text style={styles.buttonTextSecondary}>Sair da Conta</Text>
            </TouchableOpacity>
        </View>
    );
};

// ====================================================================================================
// PASSO 6: NOTIFICAÇÕES PUSH
// ====================================================================================================

// ---
// Funções para Notificações
// ---
async function registerForPushNotificationsAsync(user, db) {
    if (!user) return;

    let token;
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }
    if (finalStatus !== 'granted') {
        Alert.alert('Falha ao obter token', 'Por favor, permita as notificações push!');
        return;
    }
    token = (await Notifications.getExpoPushTokenAsync()).data;
    console.log(token);

    // Salva o token no Firestore
    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, { pushToken: token });

    return token;
}

// ====================================================================================================
// PASSO 7: NAVEGAÇÃO PRINCIPAL E ESTRUTURA DO APP
// ====================================================================================================

const AuthStack = () => (
    <Stack.Navigator>
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Cadastro' }} />
    </Stack.Navigator>
);

const AppTabs = () => {
    const { userInfo } = useContext(AuthContext);

    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                tabBarIcon: ({ focused, color, size }) => {
                    let iconComponent;
                    if (route.name === 'Home') {
                        iconComponent = <Calendar color={color} size={size} />;
                    } else if (route.name === 'Profile') {
                        iconComponent = <User color={color} size={size} />;
                    }
                    return iconComponent;
                },
                tabBarActiveTintColor: '#4299e1',
                tabBarInactiveTintColor: 'gray',
            })}
        >
            <Tab.Screen name="Home" component={userInfo?.isMentor ? MentorScreen : StudentScreen} options={{ title: 'Agenda' }} />
            <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Perfil' }} />
        </Tab.Navigator>
    );
};

// ---
// Componente Principal do App
// ---
const App = () => {
    const { user, loading, db } = useContext(AuthContext);

    useEffect(() => {
        if (user && !loading) {
            registerForPushNotificationsAsync(user, db);
        }
    }, [user, loading, db]);

    return (
        <NavigationContainer>
            {user ? <AppTabs /> : <AuthStack />}
            <StatusBar style="auto" />
        </NavigationContainer>
    );
};

// ---
// App Wrapper com Provedor de Autenticação
// ---
export default function AppWrapper() {
    return (
        <AuthProvider>
            <App />
        </AuthProvider>
    );
};

// ====================================================================================================
// ESTILIZAÇÃO DO APP
// ====================================================================================================

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
        padding: 20,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#2d3748',
        marginBottom: 20,
        marginTop: 40,
    },
    subtitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#4a5568',
        marginBottom: 10,
    },
    input: {
        width: '100%',
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
        fontSize: 16,
        borderColor: '#e2e8f0',
        borderWidth: 1,
    },
    buttonPrimary: {
        backgroundColor: '#4299e1',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginBottom: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    buttonSecondary: {
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#4299e1',
    },
    buttonText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 18,
    },
    buttonTextSecondary: {
        color: '#4299e1',
        fontWeight: 'bold',
        fontSize: 16,
    },
    errorText: {
        color: 'red',
        marginBottom: 10,
    },
    mentorItem: {
        backgroundColor: '#4299e1',
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    mentorText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    slotItem: {
        backgroundColor: '#e2e8f0',
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
        alignItems: 'center',
    },
    slotText: {
        fontSize: 16,
        color: '#2d3748',
    },
    appointmentItem: {
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderLeftWidth: 5,
        borderLeftColor: '#4299e1',
    },
    appointmentText: {
        fontSize: 16,
        color: '#4a5568',
    },
    addSlotContainer: {
        flexDirection: 'row',
        marginBottom: 20,
    },
    checkboxContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    label: {
        marginLeft: 10,
        fontSize: 16,
        color: '#4a5568',
    },
});

// A seguir, está a lista de dependências que você precisa instalar:
// npm install @react-navigation/native @react-navigation/stack @react-navigation/bottom-tabs
// npm install react-native-safe-area-context react-native-screens
// npm install firebase
// expo install expo-notifications
// npm install lucide-react-native
