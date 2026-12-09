
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const Message = sequelize.define("Message", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    username: {
        type: DataTypes.STRING(50),
        allowNull: false
    },

    message: {
        type: DataTypes.TEXT,
        allowNull: false
    }
});

module.exports = Message;
