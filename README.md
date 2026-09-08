# hospital-registration

基于 Spring Boot + MyBatis-Plus + Redis 开发的医院预约挂号系统，支持用户注册登录、医生排班管理、在线挂号、订单支付、自动取消等完整业务流程。系统采用分布式锁与乐观锁双重机制保障高并发下的号源一致性，并提供滑动验证码、IP频率限制、取消冷却期等多重防护，有效抵御恶意刷号行为。

## 功能

用户端

✅ 用户注册/登录（JWT 认证）

✅ 科室列表查询

✅ 医生列表查询（按科室）

✅ 号源查询（按医生/日期，Redis 缓存）

✅ 在线挂号（滑动验证码 + 分布式锁）

✅ 订单支付（模拟）

✅ 挂号记录查询

✅ 取消挂号（冷却期 + 每日次数限制 + 手续费）

管理端（内置）

✅ 医生排班管理（数据库初始化）

✅ 号源自动生成（排班关联）

安全防护

✅ 滑动验证码（防脚本）

✅ IP 频率限制（每分钟5次）

✅ 取消冷却期（5分钟）

✅ 每日取消次数限制（3次）

✅ Redisson 分布式锁 + 乐观锁（防超卖）

✅ Redis 缓存优化（响应时间从 800ms → 50ms）

## 环境

JDK 1.8+

MySQL 8.0+

Redis 3.0+

Maven 3.6+

```bash
git clone https://github.com/3super2bee50721/hospital-registration.git
cd hospital-registration
```

初始化数据库：

```bash
-- 在 MySQL 中执行 sql/init.sql
CREATE DATABASE hospital_db DEFAULT CHARSET utf8mb4;
USE hospital_db;
SOURCE sql/init.sql;
```

## 修改配置

编辑 src/main/resources/application.yml：

```
spring:
  datasource:
    url: jdbc:mysql://localhost:3306/hospital_db
    username: root
    password: your_password
  redis:
    host: localhost
    port: 6379
```

##启动 Redis

```
# Windows
cd C:\应用\Redis-x64-3.0.504
redis-server.exe

# Mac/Linux
redis-server
```

##启动后端

```
mvn clean install
mvn spring-boot:run
```
或在 IDEA 中运行 HospitalApplication.java

##访问前端

```
# 直接打开 frontend/index.html
# 或使用 VS Code Live Server
```


## 接口文档

认证接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | /auth/register | 用户注册 |
| `POST` | /auth/login | 用户登录 |

医生接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | /doctor/departments | 获取所有科室 |
| `GET` | /doctor/byDepartment | 按科室获取医生 |


挂号接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | /register/available | 查询可用号源 |
| `POST` | /register/lock | 锁定号源（创建订单） |
| `POST` | /register/pay | 支付确认 |
| `POST` | /register/cancel | 取消挂号 |
| `GET` | /register/records | 查询挂号记录 |


验证码接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | /captcha/create | 创建滑动验证码 |
| `POST` | /captcha/verify | 验证滑动验证码 |


## 项目结构

```
hospital-registration/
├── src/main/java/com/hospital/
│   ├── config/              # 配置类（Redis、Redisson、CORS）
│   ├── controller/          # 控制器层
│   ├── service/             # 业务逻辑层
│   ├── mapper/              # 数据访问层（MyBatis-Plus）
│   ├── entity/              # 实体类
│   ├── dto/                 # 数据传输对象
│   ├── common/              # 通用工具（统一返回、异常处理）
│   ├── util/                # 工具类（JWT）
│   └── task/                # 定时任务
├── src/main/resources/
│   ├── application.yml      # 配置文件
│   └── mapper/              # MyBatis XML
├── frontend/
│   ├── index.html           # 主页面
│   ├── css/style.css        # 样式
│   └── js/app.js            # 前端逻辑
├── sql/
│   └── init.sql             # 建表脚本
└── pom.xml                  # Maven 依赖
```

## 核心业务流程图
挂号流程

```
用户选择号源
    ↓
滑动验证码验证
    ↓    
锁定号源（状态：待支付）
    ↓   
跳转支付页面
    ↓    
用户确认支付
    ↓    
支付成功（状态：已挂号）
号源状态流转
空闲(0) → 待支付(1) → 已挂号(2)
   ↑                      ↓  
   └── 已取消(0) ←── 取消（扣手续费）
```

## 关键配置

|配置项|	默认值|说明|
| --- | --- | --- |
|LOCK_EXPIRE_MINUTES|	15分钟|支付超时时间|
|滑动验证码误差阈值	|20px|验证容错|
|取消冷却期|5分钟|号源释放后冷却|
|每日取消上限|3次|防止恶意取消|
|IP频率限制|5次/分钟|防刷接口|

## 注意事项

数据库日期：排班数据需手动插入，前端默认查询明天，请确保数据库有对应日期的排班。

Redis 必须启动：系统依赖 Redis 进行缓存、分布式锁、限流等。

支付为模拟：实际项目需对接微信/支付宝支付接口。

密码未加密：生产环境需使用 BCrypt 等加密方式。

## 后续优化方向

对接真实支付接口（微信/支付宝）

密码 BCrypt 加密存储

管理员后台管理（排班、医生、科室）

挂号短信/邮件通知

就诊评价系统

Docker 容器化部署


## 许可证
MIT License
