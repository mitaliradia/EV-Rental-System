import { useEffect, useState } from 'react';
import api from '../../services/api';

const MetricCard = ({ label, value, subtext, accent = 'text-primary-600 dark:text-primary-400' }) => (
    <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
        <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{label}</p>
        <p className={`mt-2 text-3xl font-extrabold ${accent}`}>{value}</p>
        {subtext && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{subtext}</p>}
    </div>
);

const SystemAnalytics = () => {
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchAnalytics = async () => {
        setLoading(true);
        setError('');
        try {
            const { data } = await api.get('/super-admin/analytics');
            setAnalytics(data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load system analytics.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnalytics();
    }, []);

    if (loading) {
        return (
            <div className="flex justify-center items-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 p-6 rounded-2xl text-red-700 dark:text-red-400">
                {error}
            </div>
        );
    }

    if (!analytics) return null;

    const { financials, fleet, topStations = [], monthlyRevenue = [], calculatedAt } = analytics;
    const maxMonthly = Math.max(...monthlyRevenue.map((m) => m.revenue || 0), 1);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">System Analytics</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Cached overview updated at {calculatedAt ? new Date(calculatedAt).toLocaleString() : 'N/A'}
                    </p>
                </div>
                <button onClick={fetchAnalytics} className="btn btn-secondary px-4 py-2 text-xs font-bold">
                    Refresh
                </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <MetricCard
                    label="Total Revenue"
                    value={`₹${(financials?.totalRevenue || 0).toLocaleString('en-IN')}`}
                    subtext={`${financials?.totalBookings || 0} paid bookings`}
                    accent="text-emerald-600 dark:text-emerald-400"
                />
                <MetricCard
                    label="Avg. Booking Value"
                    value={`₹${(financials?.averageRevenuePerBooking || 0).toLocaleString('en-IN')}`}
                    subtext="Across completed payments"
                    accent="text-primary-600 dark:text-primary-400"
                />
                <MetricCard
                    label="Active Fleet Utilization"
                    value={`${fleet?.utilizationRate || 0}%`}
                    subtext={`${fleet?.activeRentals || 0} of ${fleet?.totalVehicles || 0} EVs in use`}
                    accent="text-indigo-600 dark:text-indigo-400"
                />
                <MetricCard
                    label="Total Fleet Size"
                    value={fleet?.totalVehicles || 0}
                    subtext={`${fleet?.activeRentals || 0} currently active`}
                    accent="text-gray-900 dark:text-white"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
                    <h4 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Top Stations by Revenue</h4>
                    {topStations.length === 0 ? (
                        <p className="text-sm text-gray-500 dark:text-gray-400">No completed bookings yet.</p>
                    ) : (
                        <div className="space-y-3">
                            {topStations.map((station, idx) => (
                                <div key={station.stationId || idx} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50">
                                    <div>
                                        <p className="font-semibold text-gray-900 dark:text-white">{station.name}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{station.bookingsCount} bookings</p>
                                    </div>
                                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                        ₹{(station.revenue || 0).toLocaleString('en-IN')}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
                    <h4 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Monthly Revenue</h4>
                    {monthlyRevenue.length === 0 ? (
                        <p className="text-sm text-gray-500 dark:text-gray-400">No monthly revenue data yet.</p>
                    ) : (
                        <div className="space-y-3">
                            {monthlyRevenue.map((month, idx) => (
                                <div key={idx} className="space-y-1">
                                    <div className="flex justify-between text-xs font-semibold">
                                        <span className="text-gray-700 dark:text-gray-300">{month.label} ({month.bookingsCount})</span>
                                        <span className="text-gray-900 dark:text-white">₹{(month.revenue || 0).toLocaleString('en-IN')}</span>
                                    </div>
                                    <div className="w-full bg-gray-200 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                                        <div
                                            className="bg-primary-600 h-2 rounded-full"
                                            style={{ width: `${Math.min(100, ((month.revenue || 0) / maxMonthly) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SystemAnalytics;
