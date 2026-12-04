import { useEffect, useState } from 'react';
import api from '../services/api';

const RefundRequestsManager = () => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState(null);

    const fetchRequests = async () => {
        try {
            const { data } = await api.get('/refund/requests');
            setRequests(data || []);
        } catch (err) {
            console.error('Failed to load refund requests', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRequests();
    }, []);

    const handleProcess = async (bookingId, approve) => {
        const verb = approve ? 'approve and initiate' : 'reject';
        if (!window.confirm(`Are you sure you want to ${verb} this refund request?`)) return;

        setProcessingId(bookingId);
        try {
            await api.post(`/refund/process/${bookingId}`, { approve });
            fetchRequests();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to process refund');
        } finally {
            setProcessingId(null);
        }
    };

    const statusClass = (status) => {
        switch (status) {
            case 'pending': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
            case 'processing': return 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300';
            case 'completed': return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300';
            case 'failed': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
            default: return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300';
        }
    };

    return (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="bg-gray-50 dark:bg-gray-900/50 px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center">
                <h3 className="text-xl font-bold text-gray-800 dark:text-white">Refund Requests</h3>
                <button onClick={fetchRequests} className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline">
                    Refresh
                </button>
            </div>
            <div className="p-6 overflow-x-auto">
                {loading ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">Loading refund requests...</p>
                ) : requests.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-6">No refund requests found.</p>
                ) : (
                    <table className="min-w-full text-sm">
                        <thead>
                            <tr className="border-b border-gray-200 dark:border-gray-700 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <th className="px-4 py-3">Customer</th>
                                <th className="px-4 py-3">Vehicle / Station</th>
                                <th className="px-4 py-3">Amount</th>
                                <th className="px-4 py-3">Reason</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {requests.map((booking) => (
                                <tr key={booking._id} className="border-b border-gray-100 dark:border-gray-800">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-900 dark:text-white">{booking.user?.name || 'Customer'}</div>
                                        <div className="text-xs text-gray-500">{booking.user?.email}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-gray-900 dark:text-white">{booking.vehicle?.modelName || 'Vehicle'}</div>
                                        <div className="text-xs text-gray-500">{booking.station?.name || 'Station'}</div>
                                    </td>
                                    <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">
                                        ₹{(booking.refund?.amount || 0).toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-300 max-w-xs">
                                        {booking.refund?.reason || '—'}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2.5 py-1 text-xs font-bold rounded-full uppercase ${statusClass(booking.refund?.status)}`}>
                                            {booking.refund?.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        {booking.refund?.status === 'pending' ? (
                                            <div className="flex gap-2">
                                                <button
                                                    disabled={processingId === booking._id}
                                                    onClick={() => handleProcess(booking._id, true)}
                                                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    disabled={processingId === booking._id}
                                                    onClick={() => handleProcess(booking._id, false)}
                                                    className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                                                >
                                                    Reject
                                                </button>
                                            </div>
                                        ) : (
                                            <span className="text-xs text-gray-500">Processed</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default RefundRequestsManager;
