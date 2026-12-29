import React, { useState } from 'react';
import { SafeAreaView, View, Text, StyleSheet, TouchableOpacity, FlatList, Alert, Image, StatusBar, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { signOut } from 'firebase/auth';
import { decide } from '../../services/mentorshipService';
import { useMentorships } from '../../hooks/useMentorships';
import { chatParams } from '../../lib/mentorship';
import { resetTo } from '../../services/navigationService';
import { auth } from '../../services/firebaseClient';

const PRIMARY = '#1A73E8';
const BORDER = '#C7D7E5';
const TEXT = '#0C223A';
const MUTED = '#6B7280';

export default function MentorHomeScreen() {
    const navigation = useNavigation();
    const { rows, loading, error } = useMentorships('mentor');
    const requests = rows.filter(p => p.status === 'pending')
        .sort((a, b) => b.requestedAt.toMillis() - a.requestedAt.toMillis());
    const [statusMap, setStatusMap] = useState({});

    const handleLogout = async () => {
        try {
            await signOut(auth);
            resetTo('Login');
        } catch (err) {
            Alert.alert('Logout error', err.message);
        }
    };

    const respond = async (id, status) => {
        setStatusMap(prev => ({ ...prev, [id]: 'processing' }));
        try {
            const pair = await decide(id, status);
            if (status === 'accepted' && auth.currentUser) {
                navigation.navigate('ChatRoom', chatParams(pair, auth.currentUser.uid));
            }
        } catch (err) {
            Alert.alert('Could not update request', err.message);
        } finally {
            setStatusMap(prev => ({ ...prev, [id]: null }));
        }
    };

    const renderItem = ({ item }) => {
        const status = statusMap[item.id];
        const isProcessing = status === 'processing';
        const displayName = (item.menteeName || item.menteeDisplayName || '').trim();

        return (
        <View style={styles.cardOuter}>
            <View style={styles.cardInner}>
            <View style={styles.cardHeader}>
                <Image
                source={
                    item.menteeAvatarUrl
                    ? { uri: item.menteeAvatarUrl }
                    : require('../../../assets/Layer1.png')
                }
                style={styles.avatar}
                />
                <View style={{ flex: 1 }}>
                <Text style={styles.name}>{displayName || 'Loading…'}</Text>
                <Text style={styles.when}>
                    {item.requestedAt?.toDate
                    ? item.requestedAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : 'Recent'}
                </Text>
                </View>
            </View>

            <Text style={styles.msg}>{item.message || 'No message provided.'}</Text>

                <View style={styles.actionRow}>
                <TouchableOpacity
                    style={[styles.acceptBtn, isProcessing && styles.btnDisabled]}
                    disabled={isProcessing}
                    onPress={() => respond(item.id, 'accepted')}
                >
                    <Text style={styles.acceptText}>
                    {isProcessing ? 'Please wait…' : 'Accept Request'}
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.declineBtn, isProcessing && styles.btnDisabled]}
                    disabled={isProcessing}
                    onPress={() => respond(item.id, 'declined')}
                >
                    <Text style={styles.declineText}>
                    {isProcessing ? 'Please wait…' : 'Decline'}
                    </Text>
                </TouchableOpacity>
                </View>
            </View>
        </View>
        );
    };

    return (
        <SafeAreaView
            style={{
            flex: 1,
            backgroundColor: "#fff",
            paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
            }}
        >
        <View style={styles.header}>
            <Text style={styles.headerTitle}>Home</Text>
            <TouchableOpacity onPress={handleLogout} style={{ position: 'absolute', right: 16 }}>
            <Ionicons name="log-out-outline" size={22} color={TEXT} />
            </TouchableOpacity>
        </View>

        <FlatList
            data={requests}
            keyExtractor={(i) => (i.id ? String(i.id) : Math.random().toString(36))}
            renderItem={renderItem}
            contentContainerStyle={{ padding: 16, paddingBottom: 90 }}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            ListHeaderComponent={
            requests.length > 0 ? <Text style={styles.pageTitle}>Mentee Requests</Text> : null
            }
            ListEmptyComponent={
            <View style={{ padding: 24, alignItems: 'center' }}>
                <Text style={{ color: MUTED }}>
                {error || (loading ? 'Loading…' : 'No mentee requests yet.')}
                </Text>
            </View>
            }
        />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#fff' },
    header: {
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    headerTitle: { fontSize: 18, fontWeight: '700', color: TEXT },
    pageTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: TEXT,
        marginBottom: 8,
    },
    cardOuter: {
        backgroundColor: '#fff',
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: BORDER,
    },
    cardInner: { padding: 14 },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
        gap: 10,
    },
    avatar: { width: 36, height: 36, borderRadius: 18 },
    name: { fontSize: 16, fontWeight: '800', color: TEXT },
    when: { fontSize: 12, color: MUTED, marginTop: 2 },
    msg: {
        fontSize: 14,
        color: TEXT,
        lineHeight: 20,
        marginTop: 6,
        marginBottom: 10,
    },
    actionRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 4,
    },
    acceptBtn: {
        flex: 1,
        height: 44,
        backgroundColor: PRIMARY,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    acceptText: { color: '#fff', fontWeight: '800' },
    declineBtn: {
        flex: 1,
        height: 44,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: PRIMARY,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff',
    },
    declineText: { color: PRIMARY, fontWeight: '800' },
    statusAccepted: {
        marginTop: 8,
        fontSize: 14,
        fontWeight: '700',
        color: PRIMARY,
    },
    statusDeclined: {
        marginTop: 8,
        fontSize: 14,
        fontWeight: '700',
        color: MUTED,
    },
    btnDisabled: { opacity: 0.6 },
});

// mentor home screen

