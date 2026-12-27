import mongoose from "mongoose";

let connectionPromise;

const connectDB = async () => {
    const uri = process.env.MONGO_URI;
    if (!uri) {
        throw new Error("MONGO_URI is required to connect to MongoDB.");
    }

    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!connectionPromise) {
        connectionPromise = mongoose
            .connect(uri, { dbName: "transferx" })
            .then((connection) => {
                console.log(`MongoDB Connected: ${connection.connection.host}`);
                return connection;
            })
            .catch((error) => {
                connectionPromise = undefined;
                throw error;
            });
    }

    return connectionPromise;
};

export default connectDB;
